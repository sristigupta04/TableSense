
"""Glue: frame -> detections -> zones -> per-table state machines -> events."""

from .state import StateConfig, TableStateMachine
from .zones import Zones


class Pipeline:
    def __init__(
        self,
        detector,
        zones: Zones,
        state_cfg: StateConfig | None = None,
        t0: float = 0.0
    ):
        self.detector = detector
        self.zones = zones
        self.cfg = state_cfg or StateConfig()

        self.machines = {
            tid: TableStateMachine(tid, self.cfg, now=t0)
            for tid in zones.table_ids
        }

        self.queue_count = 0
        self.last_counts: dict[str, int] = {}
        self.last_dishes: dict[str, int] = {}
        self.last_det = None

    def process(self, frame, t: float) -> list[dict]:
        """Process one frame and return generated table events."""

        det = self.detector.detect(frame)
        self.last_det = det

        person_points = [
            (x, y) for x, y, *_ in det.people
        ]

        dish_points = [
            (x, y) for x, y, *_ in det.dishes
        ]

        people = self.zones.count(person_points)
        dishes = self.zones.count(dish_points)

        self.last_counts = people
        self.last_dishes = dishes

        # Prefer the dedicated QUEUE zone.
        # Fall back to DOOR for older configurations and existing tests.
        if self.zones.has_queue_zone:
            self.queue_count = self.zones.count_queue(person_points)
        else:
            self.queue_count = people.get(Zones.DOOR, 0)

        events = []

        for tid, machine in self.machines.items():
            ev = machine.update(
                t,
                people.get(tid, 0),
                dishes.get(tid, 0) > 0
            )

            if ev:
                events.append(ev)

        return events

    def states(self) -> dict[str, str]:
        """Return the current state of every configured table."""
        return {
            tid: machine.state
            for tid, machine in self.machines.items()
        }
