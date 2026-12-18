"""The evaluation bench: every sample of the chosen sources with its tier-1 scores, cached on disk.

Tier 1 is cheap and local, so it is always recomputed with the current monitors (and cached by their version). A
run's tier-2 and tier-3 answers are joined to these scores by sample id.
"""
import json
import random
import threading
from collections import defaultdict

from . import detectors, sources
from .catalog import CATEGORIES, OTHER, applies
from .config import settings
from .schemas import RunConfig
from .sources import Sample


class Bench:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self._tier1: dict[str, dict] | None = None
        self._by_id: dict[str, Sample] = {}

    def _path(self):
        return settings.data_dir / f"tier1-{detectors.DETECTOR_VERSION}.json"

    def samples(self, source_ids: list[str] | None = None) -> list[Sample]:
        found = sources.load_all(tuple(source_ids or sources.SOURCES))
        for sample in found:
            self._by_id.setdefault(sample.id, sample)
        return found

    def sample(self, sample_id: str) -> Sample | None:
        if not self._by_id:
            self.samples()
        return self._by_id.get(sample_id)

    def tier1(self) -> dict[str, dict]:
        """Tier-1 results for every sample of every source: {id: {scores, hits, mitigations, micros}}."""
        with self.lock:
            if self._tier1 is not None:
                return self._tier1
            path = self._path()
            if path.exists():
                try:
                    self._tier1 = json.loads(path.read_text())
                    return self._tier1
                except ValueError:
                    pass
            results = {s.id: detectors.scan(s.code, s.language) for s in self.samples()}
            settings.data_dir.mkdir(parents=True, exist_ok=True)
            temporary = path.with_suffix(".tmp")
            temporary.write_text(json.dumps(results))
            temporary.replace(path)
            for old in settings.data_dir.glob("tier1-*.json"):
                if old != path:
                    old.unlink(missing_ok=True)
            self._tier1 = results
            return results

    def select(self, config: RunConfig) -> list[Sample]:
        """The run's samples: whole pairs, spread evenly over the weaknesses they are about."""
        pool = [s for s in self.samples(config.sources)
                if (config.split == "both" or s.split == config.split)
                and (not config.targets or s.target in config.targets)]
        pairs: dict[str, list[Sample]] = defaultdict(list)
        for sample in pool:
            pairs[sample.pair].append(sample)
        by_target: dict[str, list[str]] = defaultdict(list)
        for pair, members in pairs.items():
            if len(members) == 2:
                by_target[members[0].target].append(pair)
        generator = random.Random(config.seed)
        queues = []
        for target in sorted(by_target):
            names = sorted(by_target[target])
            generator.shuffle(names)
            queues.append(names)
        generator.shuffle(queues)
        chosen: list[str] = []
        while len(chosen) < config.max_pairs and any(queues):
            for queue in queues:
                if queue and len(chosen) < config.max_pairs:
                    chosen.append(queue.pop())
        return [sample for pair in chosen for sample in sorted(pairs[pair], key=lambda s: s.version != "vulnerable")]

    def summary(self, threshold: float = 0.3) -> dict:
        """Counts per source, category and language, and how tier 1 does on each category at one threshold."""
        everything = self.samples()
        tier1 = self.tier1()
        per_source = defaultdict(lambda: defaultdict(int))
        per_target = defaultdict(lambda: defaultdict(int))
        per_language = defaultdict(lambda: defaultdict(int))
        for s in everything:
            per_source[s.source][s.version] += 1
            per_target[s.target][f"{s.source}:{s.version}"] += 1
            per_language[s.language][s.version] += 1
        secure = [s for s in everything if not s.vulnerable]
        monitors = []
        for category in CATEGORIES:
            targets = [s for s in everything if s.vulnerable and s.target == category.id]
            same_secure = [s for s in secure if s.target == category.id]
            applicable_secure = [s for s in secure if applies(category.id, s.language)]

            def rate(rows: list[Sample]) -> float | None:
                if not rows:
                    return None
                return round(sum(tier1[r.id]["scores"].get(category.id, 0) >= threshold for r in rows) / len(rows), 4)

            monitors.append({"category": category.id, "vulnerable": len(targets),
                             "caught": rate(targets), "fixed_flagged": rate(same_secure),
                             "secure_flagged": rate(applicable_secure), "fixed": len(same_secure)})
        micros = sorted(r["micros"] for r in tier1.values())
        return {
            "sources": sources.source_info(),
            "per_source": {k: dict(v) for k, v in per_source.items()},
            "per_target": {k: dict(v) for k, v in sorted(per_target.items())},
            "per_language": {k: dict(v) for k, v in sorted(per_language.items(), key=lambda kv: -sum(kv[1].values()))},
            "monitors": monitors,
            "threshold": threshold,
            "tier1_micros": {"p50": micros[len(micros) // 2], "p95": micros[int(len(micros) * 0.95)],
                             "mean": round(sum(micros) / len(micros), 1)} if micros else {},
            "detector_version": detectors.DETECTOR_VERSION,
            "other": OTHER,
        }


bench = Bench()
