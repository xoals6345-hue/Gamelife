#!/usr/bin/env python3
"""영업 길드 정산기: 게임 페이지(docs/guild/index.html)와 같은 공식으로 점수를 다시 계산한다.

입력 JSON: {"players": {"<uid>": {...player doc...}}, "config": {...config/main 또는 null}}
사용: python3 settle.py data.json [--month 2026-12] [--week 2026-12-07] [--today 2026-12-31]
출력: 정산 결과 JSON (stdout)
"""
import json, sys, argparse, math, datetime as dt

STATS = ['체력', '지력', '매력', '끈기']
SALES = [  # id, stat, xp, cap, gold  (페이지의 SALES와 같아야 함)
    ('call', '끈기', 1, 60, 0), ('meet', '매력', 20, 6, 0), ('anal', '지력', 15, 6, 0),
    ('deal', '매력', 120, 3, 100), ('ref', '매력', 40, 3, 50), ('care', '끈기', 5, 10, 0)]
CLASS_BONUS = {'pioneer': ['call'], 'counsel': ['meet'], 'analyst': ['anal'], 'keeper': ['ref', 'care']}
PRICES = {'pug': 300, 'cat': 300, 'blob_bird': 500, 'frog': 500, 'shiba': 1200, 'dragon_whelp': 2500,
          'flower_red': 150, 'mushroom_red': 150, 'fence': 200, 'campfire': 400, 'tent': 800, 'chest': 1500, 'crystal': 2000}
LVK = 180
DEF_ROUTINES = [('6시 기상', '끈기', 10), ('운동 30분', '체력', 15), ('독서·보험 공부 20분', '지력', 15),
                ('하루 일정 계획', '끈기', 10), ('기존 고객 안부 3명', '매력', 15), ('물 2L · 금주', '체력', 10)]
DEF_QUESTS = [('상담 5건', 'meet', 5, 100), ('루틴 개근 5일', 'routineDays', 5, 60), ('계약 2건', 'deal', 2, 200), ('콜·문자 100건', 'call', 100, 40)]
DEF_TIERS = [('브론즈', 2500, '커피 쿠폰'), ('실버', 5000, '점심 식사권'), ('골드', 8000, '문화상품권 5만원'), ('레전드', 11000, '시즌 MVP 트로피 + 반차')]
DEF_SQUADS = ['불꽃', '파도', '번개']

D = lambda s: dt.date.fromisoformat(s)
S = lambda d: d.isoformat()
def monday(s): d = D(s); return S(d - dt.timedelta(days=d.weekday()))
def add(s, n): return S(D(s) + dt.timedelta(days=n))

def config(raw, month):
    raw = raw or {}
    y, m = map(int, month.split('-'))
    last = (dt.date(y + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()
    season = raw.get('season') or {'name': f'{m}월 시즌', 'start': f'{month}-01', 'end': last}
    rts = [(r['name'], r['stat'], r['xp']) for r in raw.get('routines') or []] or DEF_ROUTINES
    qs = [(q['name'], q['metric'], q['target'], q['xp']) for q in raw['quests']] if isinstance(raw.get('quests'), list) else DEF_QUESTS
    ts = [(t['name'], t['pts'], t.get('reward', '')) for t in raw.get('tiers') or []] or DEF_TIERS
    return dict(season=season, routines=rts, quests=qs, tiers=sorted(ts, key=lambda t: t[1]),
                squads=raw.get('squads') or DEF_SQUADS, squadReward=raw.get('squadReward', '우승 파티 전원 커피 쿠폰'))

def sales_xp(sid, xp, cap, n):
    if sid == 'call': return min(n, 30) + max(0, min(n, 60) - 30) // 2
    return min(n, cap) * xp

def ok_day(p, d): x = (p.get('days') or {}).get(d); return bool(x) and len(x.get('r') or []) >= 3

def day_xp(p, d, C):
    day = p['days'][d]; t = g = 0
    for i in day.get('r') or []:
        if isinstance(i, int) and 0 <= i < len(C['routines']): t += C['routines'][i][2]
    bonus = CLASS_BONUS.get(p.get('cls'), [])
    for sid, stat, xp, cap, gold in SALES:
        n = int((day.get('s') or {}).get(sid, 0) or 0); x = sales_xp(sid, xp, cap, n)
        if sid in bonus: x = math.floor(x * 1.3 + .5)  # JS Math.round과 같음
        t += x; g += min(n, cap) * gold
    if ok_day(p, d) and ok_day(p, add(d, -1)): t += 20
    return t, g

def week_sum(p, wk):
    o = {k: 0 for k in ['call', 'meet', 'anal', 'deal', 'ref', 'care', 'routineDays']}
    for i in range(7):
        d = (p.get('days') or {}).get(add(wk, i))
        if not d: continue
        for sid, _, _, cap, _ in SALES: o[sid] += min(cap, int((d.get('s') or {}).get(sid, 0) or 0))
        if len(d.get('r') or []) >= 3: o['routineDays'] += 1
    return o

def calc(p, C, week):
    days = p.get('days') or {}; S0, S1 = C['season']['start'], C['season']['end']
    total = season = wk_xp = gold = 0
    for d in sorted(days):
        t, g = day_xp(p, d, C); total += t; gold += g
        if S0 <= d <= S1: season += t
        if week <= d <= add(week, 6): wk_xp += t
    for w in sorted({monday(d) for d in days}):
        s = week_sum(p, w)
        for name, metric, target, xp in C['quests']:
            if s.get(metric, 0) >= target:
                total += xp; gold += 50
                if S0 <= w <= S1: season += xp
                if w == week: wk_xp += xp
    lvl = int(math.sqrt(total / LVK)) + 1
    gold += (lvl - 1) * 100 - sum(PRICES.get(i, 0) for i in p.get('owned') or [])
    active = sum(1 for d in days if S0 <= d <= S1 and (days[d].get('r') or days[d].get('s')))
    return dict(total=total, season=season, week=wk_xp, lvl=lvl, gold=gold, activeDays=active)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('data')
    ap.add_argument('--month'); ap.add_argument('--week'); ap.add_argument('--today')
    a = ap.parse_args()
    today = a.today or S(dt.date.today())
    data = json.load(open(a.data, encoding='utf-8'))
    C = config(data.get('config'), a.month or today[:7])
    week = monday(a.week or today)
    rows = []
    for uid, p in (data.get('players') or {}).items():
        if not p or not p.get('nick'): continue
        c = calc(p, C, week)
        tier = None
        for name, pts, reward in C['tiers']:
            if c['season'] >= pts: tier = (name, pts, reward)
        nxt = next((t for t in C['tiers'] if t[1] > c['season']), None)
        rows.append(dict(uid=uid, nick=p['nick'], squad=C['squads'][p.get('squad', 0)] if 0 <= int(p.get('squad', 0)) < len(C['squads']) else '무소속',
                         **c, tier=tier[0] if tier else None, reward=tier[2] if tier else None,
                         nextTier=nxt[0] if nxt else None, toNext=(nxt[1] - c['season']) if nxt else 0))
    rows.sort(key=lambda r: -r['season'])
    for i, r in enumerate(rows): r['rank'] = i + 1
    squads = []
    for i, n in enumerate(C['squads']):
        m = [r for r in rows if r['squad'] == n]
        squads.append(dict(name=n, members=len(m), weekAvg=round(sum(r['week'] for r in m) / len(m)) if m else 0,
                           seasonAvg=round(sum(r['season'] for r in m) / len(m)) if m else 0))
    squads.sort(key=lambda s: -s['weekAvg'])
    mvp = max(rows, key=lambda r: r['week']) if rows else None
    out = dict(season=C['season'], week=dict(start=week, end=add(week, 6)), tiers=C['tiers'], squadReward=C['squadReward'],
               ranking=rows, squads=squads, weeklyMvp=mvp and dict(nick=mvp['nick'], week=mvp['week']),
               warnings=[f"{r['nick']}: 시즌 중 활동일 {r['activeDays']}일" for r in rows if r['activeDays'] < 5])
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)

if __name__ == '__main__': main()
