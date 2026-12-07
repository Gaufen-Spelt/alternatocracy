21.10.26

Juchasz:

Organizing women:

rural_spd: 3 > 4
old_middle_spd: 3 > 4
workers_spd: 4 > 6.



05.12.26.

Aufhauser:
white collar ability: +6 new middle -> +5 new middle SPD
economic crisis: no longer picks a left or moderate plan. One generic action now:
  6 month cooldown, crisis_program_timer -= 6, returns to root
  (reformist plan option removed)

Braun:
coalition ability: z_relation +6 > +4
  dvp_relation (grand coalition bonus) +3 > +1
snap election: removed

Wels:
snap election: removed

Breitscheid:
international relations: cooldown 8 > 10 months
foreign policy: cooldown 10 > 16 months

Dittmann:
expose rearmament: now also requires SPD to control the Foreign Ministry

Juchacz:
workers' welfare: workers_spd 3 > 2 (crisis bonus stays +2)
organizing women: workers_spd 6 > 4

Seydewitz:
class struggle: workers_spd 4 > 6
  nationalization bonus: workers_spd 4 > 6
  adds radicalization +1

Stampfer:
cooperation with KPD: communist_coalition += 1 if it is <= 0

Schumacher:
no balance change. Fundraising text is now hardcoded "+3 resources"
  instead of [+ dues +] (the effect was already +3)




= Strengths

05.12.26. (strengths nerf)

Left strength:
crisis program, support left: left_strength +10 > +5
crisis program, adopt left: left_strength +15 > +10
land reform: left_strength +8 > +6
confronting Nazis, far right: left_strength +5 > +3
media, appeal to white-collar workers: left_strength +5 > +3

Labor strength:
works councils (1st step): labor_strength +8 > +6
national and sectorial works councils (2nd step): labor_strength +8 > +6
sectorial works councils (3rd step): labor_strength +8 > +6
international relations, Keynes contact: labor_strength +8 > +6
confronting Nazis, WTB outcome: labor_strength +20 > +10

Reformist strength:
crisis program, support moderate: reformist_strength +8 > +3
international relations, LSI contacts: reformist_strength +6 > +5
  +1 if year <= 1927 (so +6 early, +5 later)
people's party: reformist_strength +15 > +10 (neorevisionist stays +15)

Baade / Leipart:
WTB plan (economic crisis): labor_strength +1 > +3



07.12.26

Works program (new/changed monthly effects)

While works_program_timer is running, each month:
economic_growth: -0.1 (if > 0)
unemployed: -0.15 (if >= 3)
pro_republic: +0.2 (if < 60)
workers_spd +0.1, workers_nsdap -0.1, workers_kpd -0.05
inflation: +0.1 if budget <= -2 and inflation < 6

NSDAP erosion (needs works_program >= 1, growth >= 2, unemployed < 12):
strength g = min(1.5, 0.5 + 0.1*(growth-2) + 0.05*(12-unemployed))
  x1.25 while works_program_timer is running
per year at g = 1 (applied as /12 per month, floored at 0):
unemployed_nsdap -4, workers_youth_nsdap -2, workers_prime_nsdap -1.5
old_middle / new_middle / rural_nsdap -3 each, catholics_nsdap -1
sa_strength -20, sh_strength -20

Businesses lose confidence:
unemployed: +2 > +1.5
new_middle_spd: -6 > -5
old_middle_spd: -6 > -5
workers_spd: -4 > -3
(rural_spd -5, unemployed_spd -4, dvp_relation -6, growth -1, timer 12 unchanged)

Capital strike:
unemployed: +5 > +3
workers_spd: x0.7 > x0.85
unemployed_spd: x0.7 > x0.8
new_middle_spd: -15 > x0.75
old_middle_spd: -15 > x0.5
rural_spd: -15 > x0.7
z_relation: -10 > -8
dvp_relation: -10 > -15
economic_growth: -4 > -5
capital_strike_seen: = 1 > += 1 (now counts strikes)
removed: all NSDAP gains (workers +8, unemployed +10,
  new_middle +15, old_middle +15, rural +15)
(pro_republic -15, timer 24 unchanged)