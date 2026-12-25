// The two scores beside the clinical one, and the key times. Simulation rules, not clinically reviewed.

const EXPECT = { team: 5, communication: 7 }; // four drug orders and the cath lab call; three family answers, two consent answers, two questions

const percent = (good, total) => Math.round((100 * good) / total);

export function teamScores(s, d) {
  const comms = s.flags.comms ?? [];
  const of = (...kinds) => comms.filter((c) => kinds.includes(c.kind));

  const team = of('order', 'call').map((c) => c.good);
  const a = s.flags.arrest;
  if (a) team.push(a.cprAt != null && a.cprAt - a.at <= 1, a.shockAt != null && a.shockAt - a.at <= 3);

  const talk = of('family', 'consent').map((c) => c.good);
  const asked = s.log.filter((e) => e.kind === 'history').length;
  const allergies = s.log.some((e) => e.kind === 'history' && /alergi/i.test(e.label));
  const good = (list) => list.filter(Boolean).length;

  const at = (id) => d.keyResults.find((k) => k.ids.includes(id));
  const times = [['Menit ke EKG', 'ecg12'], ['Menit ke aspirin', 'aspirin'], ['Menit ke aktivasi cath lab', 'cathLab']]
    .map(([label, id]) => ({ label, at: at(id).at, target: at(id).deadline }));
  if (a) times.push(
    { label: 'Menit dari VF ke RJP', at: a.cprAt == null ? null : a.cprAt - a.at, target: 1 },
    { label: 'Menit dari VF ke kejut pertama', at: a.shockAt == null ? null : a.shockAt - a.at, target: 3 });

  return {
    team: percent(good(team), Math.max(team.length, EXPECT.team + (a ? 2 : 0))),
    communication: percent(good(talk) + (asked >= 2 ? 1 : 0) + (allergies ? 1 : 0), Math.max(talk.length + 2, EXPECT.communication)),
    times,
  };
}
