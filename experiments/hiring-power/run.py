"""Hiring slice A+B (application -> contestable rejection) under different delegation setups.

Goal marking = "candidate finally rejected". Question: who holds power over a rejection,
and can the agents reach it with no human involved?
"""

from itertools import combinations

from pm4py.objects.petri_net.obj import Marking, PetriNet
from pm4py.objects.petri_net.utils.petri_utils import add_arc_from_to

from lib import banzhaf, gatekeeper, is_reachable_restricted, shapley_shubik, usability

# (transition, from place, to place, default actor)
BASE = [
    ("parse_cv", "applied", "parsed", "Screening agent"),
    ("knockout_pass", "parsed", "eligible", "Screening agent"),
    ("knockout_fail", "parsed", "proposed", "Screening agent"),
    ("score", "eligible", "scored", "Screening agent"),
    ("clear_case", "scored", "proposed", "Screening agent"),
    ("escalate", "scored", "escalated", "Screening agent"),
    ("review_escalated", "escalated", "proposed", "Recruiter"),
    ("signoff_reject", "proposed", "to_reject", "Recruiter"),
    ("signoff_invite", "proposed", "invited", "Recruiter"),
    ("draft_rejection", "to_reject", "drafted", "Communication agent"),
    ("send_rejection", "drafted", "sent", "Communication agent"),
    ("objection_lapses", "sent", "rejected", "Communication agent"),
    ("contest", "sent", "contested", "Candidate"),
    ("uphold", "contested", "rejected", "Recruiter"),
    ("revise", "contested", "revised", "Recruiter"),
]

CONFIGS = {
    "C0 map default (human signs every rejection)": ([], {}),
    "C1 auto-reject failed knock-outs": (
        [("auto_reject_knockout", "parsed", "to_reject", "Screening agent")],
        {},
    ),
    "C2 C1 + auto-reject clear fails": (
        [
            ("auto_reject_knockout", "parsed", "to_reject", "Screening agent"),
            ("auto_reject_clear", "scored", "to_reject", "Screening agent"),
        ],
        {},
    ),
    "C3 C0 + independent reviewer for contests": ([], {"uphold": "Reviewer", "revise": "Reviewer"}),
}

HUMANS = {"Recruiter", "Reviewer", "Candidate"}


def build(extra, overrides):
    net = PetriNet("hiring_AB")
    places, mapping = {}, {}

    def place(name):
        if name not in places:
            places[name] = PetriNet.Place(name)
            net.places.add(places[name])
        return places[name]

    for tname, src, dst, actor in BASE + extra:
        t = PetriNet.Transition(tname, tname)
        net.transitions.add(t)
        add_arc_from_to(place(src), t, net)
        add_arc_from_to(t, place(dst), net)
        mapping[tname] = {overrides.get(tname, actor)}
    return net, Marking({places["applied"]: 1}), Marking({places["rejected"]: 1}), mapping


def main():
    for label, (extra, overrides) in CONFIGS.items():
        net, im, fm, mapping = build(extra, overrides)
        agents = sorted({a for s in mapping.values() for a in s})
        machine = {a for a in agents if a not in HUMANS}
        allowed = {t for t in net.transitions if mapping[t.name] <= machine}
        indices = {
            "Shapley": shapley_shubik(net, im, fm, mapping),
            "Banzhaf": banzhaf(net, im, fm, mapping),
            "Gatekeeper": gatekeeper(net, im, fm, mapping),
            "Usability": usability(net, im, fm, mapping),
        }
        # smallest coalitions that can produce a rejection on their own
        minimal = []
        by_name = {t.name: t for t in net.transitions}
        for k in range(1, len(agents) + 1):
            for c in combinations(agents, k):
                if any(set(m) <= set(c) for m in minimal):
                    continue
                ts = {by_name[n] for n, a in mapping.items() if a <= set(c)}
                if is_reachable_restricted(net, im, fm, ts):
                    minimal.append(c)
        print(f"\n## {label}")
        print(f"Agents alone can reject a candidate: {is_reachable_restricted(net, im, fm, allowed)}")
        print("Minimal coalitions able to reject: " + "; ".join(" + ".join(c) for c in minimal))
        print("| Actor | " + " | ".join(indices) + " |")
        print("|---|" + "---|" * len(indices))
        for a in agents:
            print(f"| {a} | " + " | ".join(f"{indices[i].get(a, 0):.2f}" for i in indices) + " |")


if __name__ == "__main__":
    main()
