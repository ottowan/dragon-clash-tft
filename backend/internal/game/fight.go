package game

import "math/rand/v2"

const (
	Rows, Cols                            = 8, 7
	Cells                                 = Rows * Cols
	Limit                                 = 200 // tenths of a second
	Fire, Water, Earth, Wind, Light, Dark = 0, 1, 2, 3, 4, 5
)

var baseHP, basePow = [4]float64{0, 100, 200, 360}, [4]float64{0, 20, 40, 70}

// Kinds 0-5 and 6-11 follow the elements:
// six dragons (fire, water, earth, wind, light, dark), then the mages Ember, Marin, Sylvan, Zephyr, Sol and Nyx.
var reach = [13]int{2, 3, 1, 1, 3, 2, 1, 2, 1, 1, 2, 1, bossReach}
var prey = [7]int{Wind, Fire, Water, Earth, Dark, Light, -1}

var dist [Cells][Cells]int
var near [Cells][]int

func init() {
	cube := func(p int) (int, int) { r, c := p/Cols, p%Cols; return c - (r-r&1)/2, r }
	abs := func(x int) int { return max(x, -x) }
	for a := range Cells {
		for b := range Cells {
			q, r := cube(a)
			q2, r2 := cube(b)
			dq, dr := q-q2, r-r2
			dist[a][b] = max(abs(dq), abs(dr), abs(dq+dr))
			if dist[a][b] == 1 {
				near[a] = append(near[a], b)
			}
		}
	}
}

// Card is what a dragon is, wherever it stands.
type Card struct{ Kind, Age int }
type Placed struct {
	Card
	At     int     // 0-27: row from the front * 7 + column
	Bump   float64 // extra health: own element
	Daze   int     // Nyx: tenths of a second before it wakes up
	Ward   float64 // Sylvan's shield
	Mend   float64 // Sol's light, once for the whole team
	Powers int     // the owner's power cards, as bits
}
type unit struct {
	kind, el, age, side, pos, reach, next, hits   int
	hp, full, shield, pow, burn, take             float64
	slow, root, burning, hide, foe, powers, great int
	froze                                         bool
	shown                                         [2]int
}

func (u *unit) has(power int) bool { return u.powers>>power&1 == 1 }

type Result struct {
	Win    int // 0, 1, -1 even
	Ticks  int
	Struck [2]float64
	Boss   float64 // the share of health the boss has left
}

// Actor is a dragon as the fight begins.
type Actor struct{ Side, Kind, Age, Cell, HP, Shield, Daze int }

// Film is a fight for the screen: who took part, and what happened as [tick, what, who, whom, number, extra].
type Film struct {
	Actors []Actor
	Log    [][6]int
}

const (
	Move  = iota // whom: the cell
	Hit          // number: damage, extra: 1 strong, -1 weak against it
	Heal         // number: health
	Burn         // number: damage
	Push         // number: the cell it is pushed to
	Hold         // number: ticks, extra: 1 slowed, 2 rooted, 3 frozen
	Life         // number: health left, extra: shield left
	Die          //
	Boom         // number: damage
	Leap         // whom: the cell
	Great        // number: damage, extra: which of the boss's great moves
	Bless        // who: the one whose wounds called Sol's light down on its team
)

// strength evens the kinds out; it was found by letting bots play.
var strength = [12]float64{1.02, 0.93, 1.0, 1.18, 0.8, 0.94, 1.04, 1.01, 1.12, 1.01, 0.91, 1.09}

func cell(side, at int) int {
	r, c := at/Cols, at%Cols
	if side == 0 {
		return (Rows/2+r)*Cols + c
	}
	return (Rows/2-1-r)*Cols + Cols - 1 - c
}
func traits(t []Placed) (n [6]int) {
	for _, d := range t {
		if d.Kind != Boss {
			n[d.Kind%6]++
		}
	}
	return
}

// Fight plays one fight out. The film is only made when somebody wants to watch.
func Fight(teams [2][]Placed, film *Film) (res Result) {
	now := 0
	note := func(what, who, whom, number, extra int) {
		if film != nil {
			film.Log = append(film.Log, [6]int{now, what, who, whom, number, extra})
		}
	}
	var us [16]unit
	n := 0
	var grid [Cells]int8
	for i := range grid {
		grid[i] = -1
	}
	var tr [2][6]int
	var light [2]float64
	for s, t := range teams {
		tr[s] = traits(t)
		colours := 0
		for _, x := range tr[s] {
			colours += min(x, 1)
		}
		for _, d := range t {
			m, el := 1.0, Colour
			if d.Kind != Boss {
				m, el = strength[d.Kind], d.Kind%6
			}
			u := unit{kind: d.Kind, el: el, great: charge, age: d.Age, side: s, pos: cell(s, d.At), reach: reach[d.Kind], pow: basePow[d.Age] * m, take: 1, powers: d.Powers}
			u.full = (baseHP[d.Age] + d.Bump) * m
			if u.has(Rainbow) && colours > 3 {
				u.full *= rainbow
				u.pow *= rainbow
			}
			if u.has(Bond) && tr[s][u.el] > 1 {
				u.full *= bond
			}
			if u.has(Blood) && d.Bump > 0 {
				u.pow *= blood
			}
			if u.has(Front) && d.At < Cols {
				u.take *= front
			}
			if u.has(Shell) {
				u.shield += shell * u.full
			}
			if d.Kind == Boss {
				u.full, u.pow = bossHP, bossPow
			}
			u.hp = u.full
			u.shield += d.Ward * u.full
			light[s] = max(light[s], d.Mend)
			u.next = d.Daze
			u.shown[0] = round(u.hp)
			grid[u.pos] = int8(n)
			us[n] = u
			n++
		}
	}
	for i := range n {
		u := &us[i]
		if u.kind == Earth {
			u.take *= 0.8
		}
		if tr[u.side][Light] > 1 {
			u.shield += 0.1 * u.full
		}
		for j := range n {
			v := &us[j]
			if v.side != u.side || i == j || dist[u.pos][v.pos] > 1 {
				continue
			}
			if tr[u.side][Earth] > 1 && v.el == Earth {
				u.take *= 0.88
			}
			if v.kind == 6+Light {
				u.shield += 0.2 * v.full
			}
		}
		if u.kind == 6+Light {
			u.shield += 0.2 * u.full
		}
	}
	if film != nil {
		for i := range n {
			u := &us[i]
			film.Actors = append(film.Actors, Actor{u.side, u.kind, u.age, u.pos, round(u.hp), round(u.shield), u.next})
		}
	}
	// Wind leaps behind the enemy, the shadow to whoever is weakest; neither can be aimed at for a moment.
	for i := range n {
		u := &us[i]
		if u.kind != Wind && u.kind != 6+Dark {
			continue
		}
		mark, best := -1, -1e9
		for j := range n {
			v := &us[j]
			if v.side == u.side {
				continue
			}
			val := float64(dist[cell(u.side, Cols/2)][v.pos])*1000 - v.hp
			if u.kind == 6+Dark {
				val = -v.hp
			}
			if val > best {
				mark, best = j, val
			}
		}
		if mark < 0 {
			continue
		}
		to, far := -1, -1
		for _, p := range near[us[mark].pos] {
			if d := dist[p][cell(u.side, Cols/2)]; grid[p] < 0 && d > far {
				to, far = p, d
			}
		}
		if to >= 0 {
			grid[u.pos] = -1
			u.pos = to
			grid[to] = int8(i)
			note(Leap, i, to, 0, 0)
			u.next += 6
		}
		u.hide = 15 // out of sight, or the lone jumper falls before its first blow
	}
	var hurt, heal [16]float64
	res = Result{Win: -1}
	defer func() {
		for i := range n {
			if us[i].kind == Boss {
				res.Boss = max(us[i].hp, 0) / us[i].full
			}
		}
	}()
	hit := func(i, v int, x float64) float64 {
		u, edge := &us[i], 0
		t := &us[v]
		if prey[u.el] == t.el {
			x *= 1.5
			edge = 1
		} else if prey[t.el] == u.el {
			x *= 0.5
			if u.has(Brave) {
				x *= brave / 0.5
			}
			edge = -1
		}
		if u.has(Rage) && u.hp < u.full/2 {
			x *= rage
		}
		x *= t.take
		hurt[v] += x
		res.Struck[u.side] += x
		note(Hit, i, v, round(x), edge)
		return x
	}
	// great is what the boss does now and then instead of a blow.
	great := func(i, mark, t int) {
		u := &us[i]
		move := (u.great/charge - 1) % 3
		u.great += charge
		u.next = t + 10
		blow := func(v int, x float64) {
			x *= us[v].take
			hurt[v] += x
			res.Struck[u.side] += x
			note(Great, i, v, round(x), move)
		}
		far := mark
		for j := range n {
			v := &us[j]
			if v.side == u.side || v.hp <= 0 || v.hide > t {
				continue
			}
			if move == Flames && (j == mark || dist[v.pos][us[mark].pos] == 1) {
				blow(j, u.pow)
			}
			if dist[v.pos][u.pos] > dist[us[far].pos][u.pos] {
				far = j
			}
		}
		if move == Bolt {
			blow(far, 1.5*u.pow)
		} else if move == Slam {
			blow(mark, 2*u.pow)
		}
	}
	for t := 0; t < Limit; t++ {
		res.Ticks, now = t, t
		for q := range n {
			i := q
			if t%2 == 1 { // neither side always moves first
				i = n - 1 - q
			}
			u := &us[i]
			if u.hp <= 0 {
				continue
			}
			if u.burning > t && t%10 == 0 {
				hurt[i] += u.burn
				note(Burn, i, 0, round(u.burn), 0)
			}
			if t < u.next {
				continue
			}
			mark, best := -1, 1e9
			for j := range n {
				v := &us[j]
				if v.side == u.side || v.hp <= 0 || v.hide > t {
					continue
				}
				if d := float64(dist[u.pos][v.pos]) + v.hp*1e-5; d < best {
					mark, best = j, d
				}
			}
			if u.root > t && us[u.foe].hp > 0 { // Sylvan's shield has its eye
				mark = u.foe
			}
			if mark < 0 {
				continue
			}
			if u.kind == Boss && t >= u.great {
				great(i, mark, t)
				continue
			}
			v := &us[mark]
			if dist[u.pos][v.pos] > u.reach {
				if u.root <= t {
					if to := step(&grid, u.pos, v.pos, u.reach); to >= 0 {
						grid[u.pos] = -1
						u.pos = to
						grid[to] = int8(i)
						note(Move, i, to, 0, 0)
					}
				}
				u.next = t + 4
				continue
			}
			wait := 10.0
			if tr[u.side][Wind] > 1 {
				wait /= 1.15
			}
			if u.has(Haste) && t < hasty {
				wait /= haste
			}
			if u.slow > t {
				wait *= 1.3
			}
			u.next = t + int(wait+0.5)
			u.hits++
			x := u.pow
			if u.kind == 6+Wind {
				x *= 0.65
			}
			did := hit(i, mark, x)
			switch u.kind {
			case Fire:
				v.burn, v.burning = 0.15*u.pow, t+30
				if tr[u.side][Fire] > 1 {
					for j := range n {
						if w := &us[j]; w.side != u.side && w.hp > 0 && j != mark && dist[w.pos][v.pos] == 1 {
							w.burn, w.burning = 0.15*u.pow, t+30
						}
					}
				}
			case Water:
				v.slow = t + 20
				note(Hold, i, mark, 20, 1)
			case Dark:
				heal[i] += 0.3 * did
				note(Heal, i, i, round(0.3*did), 0)
			case Light:
				k, low := -1, 1.0
				for j := range n {
					if w := &us[j]; w.side == u.side && w.hp > 0 && w.hp/w.full < low {
						k, low = j, w.hp/w.full
					}
				}
				if k >= 0 {
					heal[k] += 0.5 * u.pow
					note(Heal, i, k, round(0.5*u.pow), 0)
				}
			case 6 + Water:
				if u.hits%3 == 0 {
					for _, p := range near[v.pos] {
						if v.kind != Boss && grid[p] < 0 && dist[p][u.pos] == 2 {
							grid[v.pos] = -1
							v.pos = p
							grid[p] = int8(mark)
							note(Push, i, mark, p, 0)
							break
						}
					}
					v.next = max(v.next, t+4)
				}
			case 6 + Earth:
				v.root, v.foe = t+15, i
				note(Hold, i, mark, 15, 2)
			case 6 + Wind:
				k, b := -1, 99
				for j := range n {
					if w := &us[j]; w.side != u.side && w.hp > 0 && w.hide <= t && j != mark && dist[u.pos][w.pos] <= u.reach && dist[u.pos][w.pos] < b {
						k, b = j, dist[u.pos][w.pos]
					}
				}
				if k < 0 { // nobody else near: both swords on one
					k = mark
				}
				hit(i, k, x)
			}
			if u.el == Water && !u.froze { // each water fighter once, with or without a friend
				u.froze = true
				v.next = max(v.next, t) + 10
				note(Hold, i, mark, 10, 3)
			}
		}
		// Blows of one moment land together.
		boom := [16]float64{}
		alive := [2]int{}
		for i := range n {
			u := &us[i]
			if u.hp <= 0 {
				continue
			}
			x := hurt[i]
			hurt[i] = 0
			if u.shield > 0 {
				s := min(u.shield, x)
				u.shield -= s
				x -= s
			}
			u.hp = min(u.full, u.hp-x+heal[i])
			heal[i] = 0
			if hp, sh := round(max(u.hp, 0)), round(u.shield); hp != u.shown[0] || sh != u.shown[1] {
				u.shown = [2]int{hp, sh}
				note(Life, i, 0, hp, sh)
			}
			if u.hp > 0 {
				alive[u.side]++
				continue
			}
			u.hp = 0
			note(Die, i, 0, 0, 0)
			grid[u.pos] = -1
			for j := range n {
				w := &us[j]
				if w.side == u.side || w.hp <= 0 {
					continue
				}
				if u.kind == 6+Fire && dist[u.pos][w.pos] == 1 {
					boom[j] += 1.5 * u.pow * w.take
					note(Boom, i, j, round(1.5*u.pow*w.take), 0)
				}
				if w.el == Dark && tr[w.side][Dark] > 1 {
					w.pow *= 1.12
				}
			}
		}
		hurt = boom
		for i := range n { // the light comes when the first of a team is down to half its health
			u := &us[i]
			if light[u.side] == 0 || u.hp <= 0 || u.hp >= u.full/2 {
				continue
			}
			note(Bless, i, i, 0, 0)
			for j := range n {
				if w := &us[j]; w.side == u.side && w.hp > 0 {
					heal[j] += light[u.side] * w.full
					if x := round(min(light[u.side]*w.full, w.full-w.hp)); x > 0 {
						note(Heal, j, j, x, 0)
					}
				}
			}
			light[u.side] = 0
		}
		if alive[0] == 0 || alive[1] == 0 {
			if alive[0] > 0 {
				res.Win = 0
			} else if alive[1] > 0 {
				res.Win = 1
			}
			return res
		}
	}
	left := [2]float64{}
	for i := range n {
		left[us[i].side] += us[i].hp
	}
	if left[0] > left[1] {
		res.Win = 0
	} else if left[1] > left[0] {
		res.Win = 1
	}
	res.Ticks = Limit
	return res
}

// step is the first cell on a shortest free way to within reach of the target.
func step(grid *[Cells]int8, from, to, reach int) int {
	var came [Cells]int8
	for i := range came {
		came[i] = -1
	}
	var q [Cells]int
	q[0] = from
	came[from] = int8(from)
	for h, t := 0, 1; h < t; h++ {
		p := q[h]
		if p != from && dist[p][to] <= reach {
			for int(came[p]) != from {
				p = int(came[p])
			}
			return p
		}
		for _, x := range near[p] {
			if came[x] < 0 && grid[x] < 0 {
				came[x] = int8(p)
				q[t] = x
				t++
			}
		}
	}
	best, d := -1, dist[from][to]
	for _, x := range near[from] {
		if grid[x] < 0 && dist[x][to] < d {
			best, d = x, dist[x][to]
		}
	}
	return best
}

// sensible puts short-ranged dragons in front and long-ranged ones behind.
func sensible(t []Card, rng *rand.Rand) []Placed {
	var used [Slots]bool
	out := make([]Placed, len(t))
	for i, d := range t {
		row := 0
		if reach[d.Kind] == 2 {
			row = 1
		} else if reach[d.Kind] == 3 {
			row = 2
		}
		if d.Kind == Wind || d.Kind == 6+Dark {
			row = rng.IntN(3)
		}
		at := row*Cols + rng.IntN(Cols)
		for used[at] {
			at = row*Cols + rng.IntN(Cols)
		}
		used[at] = true
		out[i] = Placed{Card: d, At: at}
	}
	return out
}
func anywhere(t []Card, rng *rand.Rand) []Placed {
	p := rng.Perm(Slots)
	out := make([]Placed, len(t))
	for i, d := range t {
		out[i] = Placed{Card: d, At: p[i]}
	}
	return out
}

func round(x float64) int { return int(x + 0.5) }
