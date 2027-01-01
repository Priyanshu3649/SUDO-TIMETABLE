from collections import defaultdict
from typing import Dict, List, Optional, Tuple

from fastapi import FastAPI
from ortools.sat.python import cp_model
from pydantic import BaseModel

app = FastAPI(title="Timetable Studio OR-Tools CP-SAT Solver", version="0.2.0")

# Weight applied to each moved session in the repair objective so that
# minimising disruption dominates the weaker quality-of-life soft terms.
MOVE_PENALTY_WEIGHT = 1000

# Soft weights for spreading the same subject across the working week.
# A second lecture of the same subject on one day is discouraged, and a
# back-to-back pair (P1+P2) is discouraged even more strongly.
SAME_DAY_PENALTY_WEIGHT = 10
BACK_TO_BACK_PENALTY_WEIGHT = 25
# A theory lecture should not share a day with its own lab double-block. Weighted
# above the same-day / back-to-back spread terms so the solver prefers moving the
# theory lecture to another day rather than stacking it onto the practical.
LAB_THEORY_SAME_DAY_WEIGHT = 200


class TimeSlotInput(BaseModel):
    id: str
    day_of_week: str
    period_number: int


class RoomCapacityInput(BaseModel):
    id: str
    max_concurrent_classes: int = 1


class RequirementInput(BaseModel):
    class_id: str
    subject_id: str
    teacher_id: str
    room_id: Optional[str] = None
    weekly_periods: int
    requires_double: bool = False
    requires_triple: bool = False
    prefer_morning: bool = False
    max_per_day: Optional[int] = None
    min_periods: Optional[int] = None
    max_periods: Optional[int] = None
    # When provided, the subject may only be scheduled on these weekdays.
    allowed_days: Optional[List[str]] = None
    # Shared-resource cap for this subject (Library=3, Sports=4, labs/classrooms=1).
    # Academic subjects should send a high value so parallel classes remain allowed.
    max_concurrent_classes: int = 99
    # For a lab requirement, the subject id of its theory counterpart (e.g. CHML ->
    # CHEM) so the solver can keep the lab block off the theory's day.
    paired_subject_id: Optional[str] = None


class TeacherUnavailableInput(BaseModel):
    teacher_id: str
    day_of_week: str
    period_number: int


class TeacherMaxConsecutiveInput(BaseModel):
    teacher_id: str
    max_consecutive: int


class LockedAssignment(BaseModel):
    class_id: str
    subject_id: str
    teacher_id: str
    time_slot_id: str
    room_id: Optional[str] = None
    day_of_week: Optional[str] = None


class AffectedInput(BaseModel):
    teacher_id: Optional[str] = None
    class_id: Optional[str] = None


class SolveRequest(BaseModel):
    school_id: Optional[str] = None
    time_slots: List[TimeSlotInput]
    requirements: List[RequirementInput]
    rooms: List[RoomCapacityInput] = []
    max_time_seconds: int = 15
    teacher_unavailable: List[TeacherUnavailableInput] = []
    teacher_max_consecutive: List[TeacherMaxConsecutiveInput] = []
    # When true a theory lecture may never share a day with its own lab block.
    # Enforced as a hard constraint (guaranteeing no stacking); set false to fall
    # back to the heavy soft penalty only.
    enforce_lab_theory_separation: bool = True


class RepairRequest(SolveRequest):
    locked_assignments: List[LockedAssignment] = []
    affected: Optional[List[AffectedInput]] = None


class AssignmentOutput(BaseModel):
    class_id: str
    subject_id: str
    teacher_id: str
    room_id: Optional[str] = None
    time_slot_id: str
    day_of_week: str


class SolveResponse(BaseModel):
    status: str
    assignments: List[AssignmentOutput] = []
    diagnostics: List[str] = []
    objective_value: Optional[float] = None
    constraint_summary: Dict[str, int] = {}


class RepairChange(BaseModel):
    class_id: str
    subject_id: str
    teacher_id: str
    from_time_slot_id: Optional[str] = None
    to_time_slot_id: Optional[str] = None


class RepairResponse(BaseModel):
    status: str
    assignments: List[AssignmentOutput] = []
    diagnostics: List[str] = []
    disruption_score: int = 0
    changes: List[RepairChange] = []
    preserved_count: int = 0
    changed_count: int = 0
    objective_value: Optional[float] = None


def _consecutive_windows(sorted_periods: List[int], size: int) -> List[List[int]]:
    """All windows of ``size`` consecutive period numbers present on a day."""
    present = set(sorted_periods)
    windows: List[List[int]] = []
    for start in sorted_periods:
        window = [start + offset for offset in range(size)]
        if all(period in present for period in window):
            windows.append(window)
    return windows


def _capacity_diagnostics(req: SolveRequest) -> List[str]:
    """Cheap pre-check for obviously infeasible loads before building the model."""
    teacher_load = defaultdict(int)
    class_load = defaultdict(int)
    for requirement in req.requirements:
        teacher_load[requirement.teacher_id] += requirement.weekly_periods
        class_load[requirement.class_id] += requirement.weekly_periods

    diagnostics: List[str] = []
    slot_count = len(req.time_slots)
    for teacher_id, load in teacher_load.items():
        if load > slot_count:
            diagnostics.append(
                f"Teacher {teacher_id} requires {load} periods, exceeding {slot_count} available slots."
            )
    for class_id, load in class_load.items():
        if load > slot_count:
            diagnostics.append(
                f"Class {class_id} requires {load} periods, exceeding {slot_count} available slots."
            )

    # Per-requirement daily-cap feasibility, mirroring the hard constraint that
    # spreads single-period subjects across the working week.
    num_days = max(1, len({slot.day_of_week for slot in req.time_slots}))
    for requirement in req.requirements:
        available_days = (
            len(requirement.allowed_days) if requirement.allowed_days else num_days
        )
        available_days = max(1, available_days)
        if requirement.requires_double or requirement.requires_triple:
            cap = requirement.max_per_day
            if cap is not None and requirement.weekly_periods > available_days * cap:
                diagnostics.append(
                    f"Class {requirement.class_id} / subject {requirement.subject_id}: "
                    f"{requirement.weekly_periods} periods exceed the per-day cap of {cap} "
                    f"across {available_days} day(s) ({available_days * cap} periods)."
                )
            continue
        if requirement.weekly_periods <= available_days:
            spread_cap = 1
        else:
            spread_cap = -(-requirement.weekly_periods // available_days)
        cap = (
            spread_cap
            if requirement.max_per_day is None
            else min(spread_cap, requirement.max_per_day)
        )
        if requirement.weekly_periods > available_days * cap:
            diagnostics.append(
                f"Class {requirement.class_id} / subject {requirement.subject_id}: "
                f"{requirement.weekly_periods} periods cannot be spread evenly — the daily cap "
                f"of {cap} over {available_days} day(s) allows only {available_days * cap} periods."
            )
    return diagnostics


def _build_model(req: SolveRequest):
    """Build the shared CP-SAT model used by both /solve and /repair."""
    model = cp_model.CpModel()
    slot_ids = [slot.id for slot in req.time_slots]
    slot_by_id = {slot.id: slot for slot in req.time_slots}

    slots_by_day: Dict[str, List[TimeSlotInput]] = defaultdict(list)
    for slot in req.time_slots:
        slots_by_day[slot.day_of_week].append(slot)

    # Rank each period within its day by period_number so "morning" is deterministic.
    period_rank: Dict[Tuple[str, int], int] = {}
    for day, day_slots in slots_by_day.items():
        for rank, period_number in enumerate(sorted({slot.period_number for slot in day_slots})):
            period_rank[(day, period_number)] = rank

    # Decision variables: x[(requirement_idx, slot_id)] in {0, 1}
    x: Dict[Tuple[int, str], "cp_model.IntVar"] = {}
    for idx, _ in enumerate(req.requirements):
        for slot_id in slot_ids:
            x[(idx, slot_id)] = model.NewBoolVar(f"x_{idx}_{slot_id}")

    summary: Dict[str, int] = {
        "hard_exact_periods": 0,
        "hard_min_periods": 0,
        "hard_max_periods": 0,
        "hard_no_class_clash": 0,
        "hard_no_teacher_clash": 0,
        "hard_no_room_clash": 0,
        "hard_max_per_day": 0,
        "hard_allowed_days": 0,
        "hard_double_blocks": 0,
        "hard_triple_blocks": 0,
        "hard_teacher_unavailable": 0,
        "hard_teacher_max_consecutive": 0,
        "hard_lab_theory_separation": 0,
        "soft_prefer_morning": 0,
        "soft_same_subject_per_day": 0,
        "soft_back_to_back_same_subject": 0,
        "soft_lab_theory_separation": 0,
        "soft_quota_target": 0,
    }

    penalties: List["cp_model.IntVar"] = []

    # --- Hard: total scheduled periods per requirement (min/target/max quotas) ---
    for idx, requirement in enumerate(req.requirements):
        total = sum(x[(idx, slot_id)] for slot_id in slot_ids)
        if requirement.min_periods is None and requirement.max_periods is None:
            model.Add(total == requirement.weekly_periods)
            summary["hard_exact_periods"] += 1
        else:
            lower = requirement.min_periods if requirement.min_periods is not None else requirement.weekly_periods
            upper = requirement.max_periods if requirement.max_periods is not None else requirement.weekly_periods
            model.Add(total >= lower)
            summary["hard_min_periods"] += 1
            model.Add(total <= upper)
            summary["hard_max_periods"] += 1
            # Pull the total toward the weekly target while respecting the bounds.
            deviation = model.NewIntVar(0, len(slot_ids), f"dev_{idx}")
            model.Add(deviation >= total - requirement.weekly_periods)
            model.Add(deviation >= requirement.weekly_periods - total)
            penalties.append(deviation)
            summary["soft_quota_target"] += 1

    # --- Hard: no clashes for class / teacher; rooms/subjects honour concurrent capacity ---
    by_class: Dict[str, List[int]] = defaultdict(list)
    by_teacher: Dict[str, List[int]] = defaultdict(list)
    by_room: Dict[str, List[int]] = defaultdict(list)
    by_subject: Dict[str, List[int]] = defaultdict(list)
    room_capacity: Dict[str, int] = {
        room.id: max(1, room.max_concurrent_classes) for room in req.rooms
    }
    subject_capacity: Dict[str, int] = {}
    for idx, requirement in enumerate(req.requirements):
        by_class[requirement.class_id].append(idx)
        by_teacher[requirement.teacher_id].append(idx)
        by_subject[requirement.subject_id].append(idx)
        subject_capacity[requirement.subject_id] = max(
            1, requirement.max_concurrent_classes
        )
        if requirement.room_id:
            by_room[requirement.room_id].append(idx)
            if requirement.room_id not in room_capacity:
                room_capacity[requirement.room_id] = max(
                    1, requirement.max_concurrent_classes
                )

    for slot_id in slot_ids:
        for indices in by_class.values():
            if len(indices) > 1:
                model.Add(sum(x[(idx, slot_id)] for idx in indices) <= 1)
                summary["hard_no_class_clash"] += 1
        for indices in by_teacher.values():
            if len(indices) > 1:
                model.Add(sum(x[(idx, slot_id)] for idx in indices) <= 1)
                summary["hard_no_teacher_clash"] += 1
        for room_id, indices in by_room.items():
            if not indices:
                continue
            capacity = room_capacity.get(room_id, 1)
            model.Add(sum(x[(idx, slot_id)] for idx in indices) <= capacity)
            summary["hard_no_room_clash"] += 1
        for subject_id, indices in by_subject.items():
            if len(indices) <= 1:
                continue
            capacity = subject_capacity.get(subject_id, 99)
            if capacity >= len(indices):
                continue
            model.Add(sum(x[(idx, slot_id)] for idx in indices) <= capacity)
            summary["hard_no_room_clash"] += 1

    # --- Hard: max lectures of a requirement per day ---
    # Normal single-period subjects are spread evenly across the working days:
    # at most 1 period/day when they fit within the week, otherwise the ceiling
    # of (weekly_periods / days). An explicit maxPerDay is always honoured and
    # can only tighten the cap, never silently relax it.
    num_working_days = max(1, len(slots_by_day))
    for idx, requirement in enumerate(req.requirements):
        if requirement.requires_double or requirement.requires_triple:
            # Consecutive blocks already concentrate a fixed number of periods on
            # one day; only an explicit cap applies.
            if requirement.max_per_day is None:
                continue
            day_cap = requirement.max_per_day
        else:
            available_days = (
                len(requirement.allowed_days)
                if requirement.allowed_days
                else num_working_days
            )
            available_days = max(1, available_days)
            if requirement.weekly_periods <= available_days:
                spread_cap = 1
            else:
                spread_cap = -(-requirement.weekly_periods // available_days)
            day_cap = (
                spread_cap
                if requirement.max_per_day is None
                else min(spread_cap, requirement.max_per_day)
            )
        for day_slots in slots_by_day.values():
            model.Add(sum(x[(idx, slot.id)] for slot in day_slots) <= day_cap)
            summary["hard_max_per_day"] += 1

    # --- Hard: subject may only be scheduled on explicitly allowed weekdays ---
    for idx, requirement in enumerate(req.requirements):
        if not requirement.allowed_days:
            continue
        allowed = set(requirement.allowed_days)
        for slot_id in slot_ids:
            if slot_by_id[slot_id].day_of_week not in allowed:
                model.Add(x[(idx, slot_id)] == 0)
                summary["hard_allowed_days"] += 1

    # --- Hard: double/triple lecture blocks (consecutive periods, same day) ---
    for idx, requirement in enumerate(req.requirements):
        group_size = 0
        if requirement.requires_triple:
            group_size = 3
        elif requirement.requires_double:
            group_size = 2
        if group_size == 0 or requirement.weekly_periods < group_size:
            continue

        group_count = requirement.weekly_periods // group_size
        blocks: List[Tuple[str, "cp_model.IntVar", List[str]]] = []
        for day, day_slots in slots_by_day.items():
            slots_by_period: Dict[int, str] = {}
            for slot in day_slots:
                slots_by_period[slot.period_number] = slot.id
            sorted_periods = sorted(slots_by_period.keys())
            for window in _consecutive_windows(sorted_periods, group_size):
                covered = [slots_by_period[period] for period in window]
                block = model.NewBoolVar(f"blk_{idx}_{day}_{window[0]}")
                for covered_slot in covered:
                    model.Add(block <= x[(idx, covered_slot)])
                blocks.append((day, block, covered))

        if not blocks:
            continue

        model.Add(sum(block for _, block, _ in blocks) == group_count)

        # Blocks granted on the same day must not share any slot.
        for i in range(len(blocks)):
            day_i, block_i, covered_i = blocks[i]
            covered_i_set = set(covered_i)
            for j in range(i + 1, len(blocks)):
                day_j, block_j, covered_j = blocks[j]
                if day_i == day_j and covered_i_set & set(covered_j):
                    model.Add(block_i + block_j <= 1)

        if group_size == 2:
            summary["hard_double_blocks"] += 1
        else:
            summary["hard_triple_blocks"] += 1

    # --- Hard: teacher unavailable (teacher, day, period) combinations ---
    unavailable = {
        (entry.teacher_id, entry.day_of_week, entry.period_number)
        for entry in req.teacher_unavailable
    }
    if unavailable:
        for idx, requirement in enumerate(req.requirements):
            for slot_id in slot_ids:
                slot = slot_by_id[slot_id]
                if (requirement.teacher_id, slot.day_of_week, slot.period_number) in unavailable:
                    model.Add(x[(idx, slot_id)] == 0)
                    summary["hard_teacher_unavailable"] += 1

    # --- Hard: teacher max consecutive periods in a row on a day ---
    teacher_requirements: Dict[str, List[int]] = defaultdict(list)
    for idx, requirement in enumerate(req.requirements):
        teacher_requirements[requirement.teacher_id].append(idx)
    for constraint in req.teacher_max_consecutive:
        indices = teacher_requirements.get(constraint.teacher_id)
        if not indices or constraint.max_consecutive < 0:
            continue
        window_size = constraint.max_consecutive + 1
        for day_slots in slots_by_day.values():
            slots_by_period = {slot.period_number: slot.id for slot in day_slots}
            sorted_periods = sorted(slots_by_period.keys())
            for window in _consecutive_windows(sorted_periods, window_size):
                covered = [slots_by_period[period] for period in window]
                model.Add(
                    sum(x[(idx, slot_id)] for idx in indices for slot_id in covered)
                    <= constraint.max_consecutive
                )
                summary["hard_teacher_max_consecutive"] += 1

    # --- Soft: spread single-period lectures across the week ---
    # A second lecture of the same subject on one day is penalised, and a
    # back-to-back pair (consecutive period numbers) is penalised even more.
    # Double/triple blocks are intentionally concentrated and are skipped.
    for idx, requirement in enumerate(req.requirements):
        if requirement.requires_double or requirement.requires_triple:
            continue
        for day, day_slots in slots_by_day.items():
            excess = model.NewIntVar(0, len(day_slots), f"excess_{idx}_{day}")
            model.Add(excess >= sum(x[(idx, slot.id)] for slot in day_slots) - 1)
            penalties.append(SAME_DAY_PENALTY_WEIGHT * excess)
            summary["soft_same_subject_per_day"] += 1

            ordered = sorted(day_slots, key=lambda slot: slot.period_number)
            for first, second in zip(ordered, ordered[1:]):
                if second.period_number - first.period_number != 1:
                    continue
                back_to_back = model.NewBoolVar(
                    f"b2b_{idx}_{day}_{first.period_number}"
                )
                model.Add(back_to_back <= x[(idx, first.id)])
                model.Add(back_to_back <= x[(idx, second.id)])
                model.Add(
                    back_to_back >= x[(idx, first.id)] + x[(idx, second.id)] - 1
                )
                penalties.append(BACK_TO_BACK_PENALTY_WEIGHT * back_to_back)
                summary["soft_back_to_back_same_subject"] += 1

    # --- Hard/soft: keep a subject's theory lectures away from its own lab block ---
    # Lab requirements carry the subject id of their theory counterpart; sharing a
    # day between the two is forbidden (hard) by default so practicals never stack
    # onto the theory lecture. When disabled it degrades to a heavy soft penalty.
    req_index_by_class_subject: Dict[Tuple[str, str], int] = {}
    for idx, requirement in enumerate(req.requirements):
        req_index_by_class_subject[(requirement.class_id, requirement.subject_id)] = idx
    for idx, requirement in enumerate(req.requirements):
        if not requirement.paired_subject_id:
            continue
        other = req_index_by_class_subject.get(
            (requirement.class_id, requirement.paired_subject_id)
        )
        if other is None or other == idx:
            continue
        for day, day_slots in slots_by_day.items():
            theory_any = model.NewBoolVar(f"lab_theory_a_{idx}_{day}")
            model.AddMaxEquality(
                theory_any, [x[(other, slot.id)] for slot in day_slots]
            )
            lab_any = model.NewBoolVar(f"lab_theory_b_{idx}_{day}")
            model.AddMaxEquality(lab_any, [x[(idx, slot.id)] for slot in day_slots])
            if req.enforce_lab_theory_separation:
                model.Add(theory_any + lab_any <= 1)
                summary["hard_lab_theory_separation"] += 1
            else:
                same_day = model.NewBoolVar(f"lab_theory_c_{idx}_{day}")
                model.Add(same_day <= theory_any)
                model.Add(same_day <= lab_any)
                model.Add(same_day >= theory_any + lab_any - 1)
                penalties.append(LAB_THEORY_SAME_DAY_WEIGHT * same_day)
        summary["soft_lab_theory_separation"] += 1

    # --- Soft: prefer_morning pushes lectures toward earlier period numbers ---
    for idx, requirement in enumerate(req.requirements):
        if not requirement.prefer_morning:
            continue
        summary["soft_prefer_morning"] += 1
        for slot_id in slot_ids:
            slot = slot_by_id[slot_id]
            weight = period_rank.get((slot.day_of_week, slot.period_number), 0)
            if weight > 0:
                penalties.append(weight * x[(idx, slot_id)])

    return model, x, slot_ids, slot_by_id, penalties, summary


def _extract_assignments(solver, x, req, slot_ids, slot_by_id) -> List[AssignmentOutput]:
    assignments: List[AssignmentOutput] = []
    for idx, requirement in enumerate(req.requirements):
        for slot_id in slot_ids:
            if solver.Value(x[(idx, slot_id)]) == 1:
                slot = slot_by_id[slot_id]
                assignments.append(
                    AssignmentOutput(
                        class_id=requirement.class_id,
                        subject_id=requirement.subject_id,
                        teacher_id=requirement.teacher_id,
                        room_id=requirement.room_id,
                        time_slot_id=slot_id,
                        day_of_week=slot.day_of_week,
                    )
                )
    return assignments


@app.get("/health")
def health():
    return {"status": "ok", "engine": "ortools-cp-sat"}


@app.post("/solve", response_model=SolveResponse)
def solve_timetable(req: SolveRequest):
    if not req.time_slots or not req.requirements:
        return SolveResponse(
            status="INFEASIBLE",
            diagnostics=["Missing time_slots or requirements."],
        )

    diagnostics = _capacity_diagnostics(req)
    if diagnostics:
        return SolveResponse(status="INFEASIBLE", diagnostics=diagnostics)

    model, x, slot_ids, slot_by_id, penalties, summary = _build_model(req)

    if penalties:
        model.Minimize(sum(penalties))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = float(req.max_time_seconds)
    status = solver.Solve(model)

    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return SolveResponse(
            status="INFEASIBLE",
            diagnostics=[
                "CP-SAT could not find a conflict-free timetable with the given constraints."
            ],
            constraint_summary=summary,
        )

    assignments = _extract_assignments(solver, x, req, slot_ids, slot_by_id)
    objective_value = float(solver.ObjectiveValue()) if penalties else None

    return SolveResponse(
        status="OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE",
        assignments=assignments,
        objective_value=objective_value,
        constraint_summary=summary,
    )


@app.post("/repair", response_model=RepairResponse)
def repair_timetable(req: RepairRequest):
    if not req.time_slots or not req.requirements:
        return RepairResponse(
            status="INFEASIBLE",
            diagnostics=["Missing time_slots or requirements."],
        )

    diagnostics = _capacity_diagnostics(req)
    if diagnostics:
        return RepairResponse(status="INFEASIBLE", diagnostics=diagnostics)

    model, x, slot_ids, slot_by_id, penalties, _summary = _build_model(req)

    slot_id_set = set(slot_ids)
    requirement_index: Dict[Tuple[str, str, str], List[int]] = defaultdict(list)
    for idx, requirement in enumerate(req.requirements):
        requirement_index[
            (requirement.class_id, requirement.subject_id, requirement.teacher_id)
        ].append(idx)

    def matches_affected(entry: LockedAssignment) -> bool:
        if not req.affected:
            return False
        for filter_entry in req.affected:
            teacher_ok = (
                filter_entry.teacher_id is None or filter_entry.teacher_id == entry.teacher_id
            )
            class_ok = filter_entry.class_id is None or filter_entry.class_id == entry.class_id
            if teacher_ok and class_ok:
                return True
        return False

    # Split the supplied baseline into sessions that must stay put and sessions
    # that may be re-optimised (only when they match ``affected``).
    fixed_entries: List[Tuple[int, str, LockedAssignment]] = []
    free_entries: List[Tuple[int, str, LockedAssignment]] = []
    for entry in req.locked_assignments:
        if entry.time_slot_id not in slot_id_set:
            diagnostics.append(
                f"Locked slot {entry.time_slot_id} is not in time_slots; ignored."
            )
            continue
        indices = requirement_index.get((entry.class_id, entry.subject_id, entry.teacher_id))
        if not indices:
            diagnostics.append(
                "Locked assignment "
                f"{entry.class_id}/{entry.subject_id}/{entry.teacher_id} has no matching requirement; ignored."
            )
            continue
        idx = indices[0]
        if matches_affected(entry):
            free_entries.append((idx, entry.time_slot_id, entry))
        else:
            fixed_entries.append((idx, entry.time_slot_id, entry))

    # Locked sessions are pinned to their existing slot.
    for idx, slot_id, _entry in fixed_entries:
        model.Add(x[(idx, slot_id)] == 1)

    # Minimise disruption: reward each re-optimisable session for staying put.
    move_terms: List["cp_model.IntVar"] = []
    for idx, slot_id, _entry in free_entries:
        moved = model.NewIntVar(0, 1, f"moved_{idx}_{slot_id}")
        model.Add(moved >= 1 - x[(idx, slot_id)])
        move_terms.append(moved)
    penalties.extend(MOVE_PENALTY_WEIGHT * term for term in move_terms)

    objective_present = bool(penalties)
    if objective_present:
        model.Minimize(sum(penalties))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = float(req.max_time_seconds)
    status = solver.Solve(model)

    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return RepairResponse(
            status="INFEASIBLE",
            diagnostics=diagnostics
            + ["CP-SAT could not repair the timetable with the locked assignments."],
        )

    assignments = _extract_assignments(solver, x, req, slot_ids, slot_by_id)
    objective_value = float(solver.ObjectiveValue()) if objective_present else None

    final_slots: Dict[int, set] = defaultdict(set)
    for idx in range(len(req.requirements)):
        for slot_id in slot_ids:
            if solver.Value(x[(idx, slot_id)]) == 1:
                final_slots[idx].add(slot_id)

    original_slots_by_idx: Dict[int, set] = defaultdict(set)
    for idx, slot_id, _entry in fixed_entries:
        original_slots_by_idx[idx].add(slot_id)
    for idx, slot_id, _entry in free_entries:
        original_slots_by_idx[idx].add(slot_id)

    added_pool: Dict[int, List[str]] = {
        idx: [sid for sid in final_slots[idx] if sid not in original_slots_by_idx[idx]]
        for idx in final_slots
    }

    changes: List[RepairChange] = []
    preserved_count = 0
    for idx, slot_id, entry in free_entries:
        if slot_id in final_slots[idx]:
            preserved_count += 1
            continue
        to_slot_id = added_pool[idx].pop(0) if added_pool[idx] else None
        changes.append(
            RepairChange(
                class_id=entry.class_id,
                subject_id=entry.subject_id,
                teacher_id=entry.teacher_id,
                from_time_slot_id=slot_id,
                to_time_slot_id=to_slot_id,
            )
        )

    # Sessions that were explicitly locked never moved.
    preserved_count += len(fixed_entries)

    if fixed_entries or free_entries:
        diagnostics.append(
            f"Locked {len(fixed_entries)} session(s); "
            f"{len(free_entries)} session(s) free to re-optimise."
        )

    return RepairResponse(
        status="OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE",
        assignments=assignments,
        diagnostics=diagnostics,
        disruption_score=len(changes),
        changes=changes,
        preserved_count=preserved_count,
        changed_count=len(changes),
        objective_value=objective_value,
    )
