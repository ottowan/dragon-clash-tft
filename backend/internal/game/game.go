package game

import (
	"errors"
	"math/rand/v2"
	"slices"
)

var ErrMove = errors.New("not allowed")

type Dragon struct {
	ID, Kind, Age int
	At            int // 0-27 on the board, front row first; 28-32 on the bench; -1 hidden from rivals
	HP, Pow       int
}

type Offer struct {
	Kind, Age, HP, Pow int
	By                 int // who took it from the shared table, or -1
}

type Player struct {
	Hero, Stars, Uses int
	Armed             bool // Sylvan, Sol or Nyx will act before this round's fight
	Team              []Dragon
	Shop              []Offer
	Left              int // dragons still to take from the shop
	Rerolls           int
	Help              bool // the shop is better because this player is behind
	Frozen            *Dragon
	Powers            []int   // power cards, for good
	Hand              []int   // the powers on offer; empty once chosen
	Swaps             int     // how often the hand may still be changed
	kin               float64 // how much extra health its own element gets
}

type Battle struct {
	Seats  [2]int
	Shadow bool // the second seat only lends its team and wins nothing
	Film
	Winner int // 0, 1, -1 even
	Stars  [2]int
	Long   int64
	Share  int // how much of the boss's health the first seat took, in per cent
}

type Cast struct{ Seat, Target int }

type Game struct {
	Players []Player
	Round   int
	Phase   string // draft, power, plan, fight, over; after round 4 lair, hunt, loot
	Table   []Offer
	Order   []int
	At      int
	Foe     []int
	Battles []Battle
	Casts   []Cast
	ids     int
	early   [6]int // the kinds of rounds 1 and 2: a dragon or a mage of each element
	rng     *rand.Rand
}

func New(heroes []int, rng *rand.Rand) *Game {
	g := &Game{rng: rng}
	for _, h := range heroes {
		g.Players = append(g.Players, Player{Hero: h, Uses: uses[h], Team: []Dragon{}, Shop: []Offer{}, Powers: []int{}, Hand: []int{}, Swaps: 1, kin: kinship(h, len(heroes))})
	}
	for e := range g.early {
		g.early[e] = e + 6*rng.IntN(2)
	}
	g.begin(1)
	return g
}

func offer(c Card) Offer {
	hp, pow := stats(c)
	return Offer{Kind: c.Kind, Age: c.Age, HP: hp, Pow: pow, By: -1}
}

func stats(c Card) (int, int) {
	return round(baseHP[c.Age] * strength[c.Kind]), round(basePow[c.Age] * strength[c.Kind])
}

func (g *Game) begin(r int) {
	g.Round, g.Battles, g.Casts, g.Table, g.Order, g.At = r, nil, nil, nil, nil, 0
	g.pair()
	for i := range g.Players {
		p := &g.Players[i]
		p.Armed, p.Shop, p.Left, p.Rerolls, p.Help = false, []Offer{}, 0, 0, false
		if p.Frozen != nil {
			p.squeeze(Card{p.Frozen.Kind, p.Frozen.Age}, r)
			g.add(p, Card{p.Frozen.Kind, p.Frozen.Age})
			p.Frozen = nil
		}
		p.fill(caps[r])
	}
	if Empowered(r) {
		g.Phase = "power"
		for i := range g.Players {
			g.hand(&g.Players[i])
		}
		return
	}
	if !Shared(r) {
		g.stock()
		return
	}
	g.Phase = "draft"
	n := len(g.Players)
	g.Order = g.rng.Perm(n)
	slices.SortStableFunc(g.Order, func(a, b int) int { return g.Players[a].Stars - g.Players[b].Stars })
	back := slices.Clone(g.Order)
	slices.Reverse(back)
	for k := 1; k < picks[r]; k++ {
		g.Order = append(g.Order, back...)
	}
	for range picks[r]*n + 3 {
		g.Table = append(g.Table, offer(g.card(nil, 0, 0)))
	}
}

// stock opens the shops, once any power cards are chosen.
func (g *Game) stock() {
	top := 0
	for _, p := range g.Players {
		top = max(top, p.Stars)
	}
	for i := range g.Players {
		p := &g.Players[i]
		if n := len(p.Powers); g.Phase == "power" && n > 0 && p.Powers[n-1] == Friend {
			g.friend(p)
		}
		p.Left, p.Rerolls, p.Help = picks[g.Round], 1, top-p.Stars >= behind
		if p.has(Double) && g.Round == double {
			p.Left++
		}
		g.deal(p)
	}
	g.Phase = "plan"
}

// pair draws the opponents, never the same one twice in a row when there is a choice.
// With an odd number, the seat left over fights a copy of somebody's team.
func (g *Game) pair() {
	n := len(g.Players)
	old := g.Foe
	for try := 0; ; try++ {
		p := g.rng.Perm(n)
		g.Foe = make([]int, n)
		again := false
		for k := 0; k+1 < n; k += 2 {
			g.Foe[p[k]], g.Foe[p[k+1]] = p[k+1], p[k]
		}
		if n%2 == 1 {
			g.Foe[p[n-1]] = p[g.rng.IntN(n-1)]
		}
		for i := range old {
			again = again || old[i] == g.Foe[i]
		}
		if !again || n == 2 || try > 60 {
			return
		}
	}
}

func (g *Game) card(own []Dragon, more, like float64) Card {
	age := 1
	if g.rng.Float64() < teen[g.Round]+more {
		age = 2
	}
	if len(own) > 0 && g.rng.Float64() < like {
		return Card{own[g.rng.IntN(len(own))].Kind, age}
	}
	if g.Round <= 2 {
		return Card{g.early[g.rng.IntN(6)], age}
	}
	return Card{g.rng.IntN(12), age}
}

func (g *Game) deal(p *Player) {
	n, more := 5, 0.0
	if p.Help {
		n, more = 5+extra, lift
	}
	if p.has(Eye) {
		more += eye
	}
	p.Shop = []Offer{}
	for range n {
		p.Shop = append(p.Shop, offer(g.card(p.Team, more, bias)))
	}
	if p.has(Twin) && (g.Round > 3 || g.rng.Float64() < twin) {
		var own []Card
		for _, d := range p.Team {
			if d.Age < 3 {
				own = append(own, Card{d.Kind, d.Age})
			}
		}
		if len(own) > 0 {
			p.Shop[g.rng.IntN(len(p.Shop))] = offer(own[g.rng.IntN(len(own))])
		}
	}
}

func (p *Player) at(id int) int {
	return slices.IndexFunc(p.Team, func(d Dragon) bool { return d.ID == id })
}

func (p *Player) on(place int) int {
	return slices.IndexFunc(p.Team, func(d Dragon) bool { return d.At == place })
}

func (p *Player) fielded() (n int) {
	for _, d := range p.Team {
		if d.At < Slots {
			n++
		}
	}
	return
}

// spot is where a new dragon goes: a fitting row while the field has room, else the bench, else -1.
func (p *Player) spot(kind, limit int) int {
	if p.fielded() < limit {
		row := min(reach[kind]-1, 2)
		for _, r := range []int{row, 1, 2, 0} {
			for _, c := range []int{3, 2, 4, 1, 5, 0, 6} {
				if p.on(r*Cols+c) < 0 {
					return r*Cols + c
				}
			}
		}
	}
	for b := Slots; b < Slots+Bench; b++ {
		if p.on(b) < 0 {
			return b
		}
	}
	return -1
}

// fits tells whether a card can be taken without letting a dragon go.
func (p *Player) fits(c Card, limit int) bool {
	return p.spot(c.Kind, limit) >= 0 || c.Age < 3 && slices.ContainsFunc(p.Team, func(d Dragon) bool { return d.Kind == c.Kind && d.Age == c.Age })
}

// squeeze lets the least useful dragon go when a card would not fit.
func (p *Player) squeeze(c Card, r int) {
	if !p.fits(c, caps[r]) {
		w := p.worst(caps[r])
		p.Team = slices.Delete(p.Team, w, w+1)
	}
}

func (g *Game) add(p *Player, c Card) {
	g.ids++
	at := p.spot(c.Kind, caps[g.Round])
	if at < 0 {
		at = Slots + Bench // merges at once
	}
	p.Team = append(p.Team, Dragon{ID: g.ids, Kind: c.Kind, Age: c.Age, At: at})
	p.settle(caps[g.Round])
}

// settle merges pairs, where the first one was put or else on the board, and works the numbers out again.
func (p *Player) settle(limit int) {
again:
	for i := range p.Team {
		for j := i + 1; j < len(p.Team); j++ {
			a, b := &p.Team[i], &p.Team[j]
			if a.Kind == b.Kind && a.Age == b.Age && a.Age < 3 {
				if a.At >= Slots {
					a.At = min(a.At, b.At)
				}
				a.Age++
				p.Team = slices.Delete(p.Team, j, j+1)
				goto again
			}
		}
	}
	p.fill(limit)
	for i := range p.Team {
		d := &p.Team[i]
		d.HP, d.Pow = stats(Card{d.Kind, d.Age})
		if d.Kind%6 == p.Hero {
			d.HP += round(p.gift(d.Age) * strength[d.Kind])
		}
	}
}

// fill sends the best of the bench to the board while there is room.
func (p *Player) fill(limit int) {
	for p.fielded() < limit {
		b := -1
		for i, d := range p.Team {
			if d.At >= Slots && (b < 0 || d.Age > p.Team[b].Age) {
				b = i
			}
		}
		if b < 0 {
			return
		}
		p.Team[b].At = p.spot(p.Team[b].Kind, limit)
	}
}

func (g *Game) Turn() int {
	if g.Phase == "draft" {
		return g.Order[g.At]
	}
	return -1
}

// Pick takes a dragon from the shared table or the seat's own shop.
func (g *Game) Pick(seat, i int) error {
	p := &g.Players[seat]
	from := p.Shop
	if g.Phase == "draft" && g.Turn() == seat {
		from = g.Table
	} else if g.Phase != "plan" && g.Phase != "loot" || p.Left == 0 {
		return ErrMove
	}
	if i < 0 || i >= len(from) || from[i].By >= 0 {
		return ErrMove
	}
	c := Card{from[i].Kind, from[i].Age}
	if !p.fits(c, caps[g.Round]) {
		return ErrMove
	}
	from[i].By = seat
	g.add(p, c)
	if g.Phase != "draft" {
		p.Left--
		return nil
	}
	if g.At++; g.At == len(g.Order) {
		g.Phase = "plan"
	}
	return nil
}

func (g *Game) Reroll(seat int) error {
	p := &g.Players[seat]
	if g.Phase != "plan" || p.Left == 0 || p.Rerolls == 0 || slices.ContainsFunc(p.Shop, func(o Offer) bool { return o.By >= 0 }) {
		return ErrMove
	}
	p.Rerolls--
	g.deal(p)
	return nil
}

// Free lets a dragon go for good.
func (g *Game) Free(seat, id int) error {
	p := &g.Players[seat]
	i := p.at(id)
	if g.Phase != "plan" && g.Phase != "loot" && !(g.Phase == "draft" && g.Turn() == seat) || i < 0 || len(p.Team) < 2 {
		return ErrMove
	}
	p.Team = slices.Delete(p.Team, i, i+1)
	return nil
}

// Move puts a dragon on a place and swaps with whoever stands there.
func (g *Game) Move(seat, id, to int) error {
	p := &g.Players[seat]
	i := p.at(id)
	if g.Phase != "plan" && g.Phase != "lair" || i < 0 || to < 0 || to >= Slots+Bench || p.Team[i].At == to {
		return ErrMove
	}
	from, j := p.Team[i].At, p.on(to)
	if j < 0 && to < Slots && from >= Slots && p.fielded() >= caps[g.Round] {
		return ErrMove
	}
	p.Team[i].At = to
	if j >= 0 {
		p.Team[j].At = from
	}
	return nil
}

// Use spends a skill. Ember names a baby dragon, Marin a card left in the shop; the others need no target.
func (g *Game) Use(seat, target int) error {
	p := &g.Players[seat]
	if g.Phase != "plan" || p.Uses == 0 || p.Armed {
		return ErrMove
	}
	switch p.Hero {
	case Ember:
		i := p.at(target)
		if i < 0 || p.Team[i].Age != 1 {
			return ErrMove
		}
		p.Team[i].Age = 2
		p.settle(caps[g.Round])
	case Marin:
		if target < 0 || target >= len(p.Shop) || p.Shop[target].By >= 0 || p.Left > 0 || g.Round == Rounds {
			return ErrMove
		}
		o := &p.Shop[target]
		o.By = seat
		p.Frozen = &Dragon{Kind: o.Kind, Age: o.Age, HP: o.HP, Pow: o.Pow, At: -1}
	case Zephyr:
		if p.Left == 0 {
			return ErrMove
		}
		p.Left++
		g.deal(p)
	default:
		p.Armed = true
	}
	p.Uses--
	g.Casts = append(g.Casts, Cast{seat, target})
	return nil
}

// Lock ends planning.
func (g *Game) Lock() {
	for i := range g.Players {
		p := &g.Players[i]
		p.fill(caps[g.Round])
		p.Shop = []Offer{}
	}
}

func (g *Game) line(seat int) (l []Placed) {
	p := g.Players[seat]
	for _, d := range p.Team {
		if d.At < Slots {
			x := Placed{Card: Card{d.Kind, d.Age}, At: d.At}
			if p.Hero == Sylvan && p.Armed {
				x.Ward = ward
			}
			if p.Hero == Sol && p.Armed {
				x.Mend = light(len(g.Players), g.Round)
			}
			l = append(l, x)
		}
	}
	return p.dress(l)
}

func strongest(l []Placed) (b int) {
	for i, d := range l {
		if d.Age > l[b].Age {
			b = i
		}
	}
	return
}

// lines are both teams with every skill that waited for the fight.
func (g *Game) lines(a, b int) [2][]Placed {
	l := [2][]Placed{g.line(a), g.line(b)}
	for s, seat := range []int{a, b} {
		if p := g.Players[seat]; p.Hero == Nyx && p.Armed && len(l[1-s]) > 0 {
			l[1-s][strongest(l[1-s])].Daze = daze
		}
	}
	return l
}

func (g *Game) Clash() {
	g.Battles = nil
	for a, b := range g.Foe {
		shadow := g.Foe[b] != a
		if !shadow && b < a {
			continue
		}
		x := Battle{Seats: [2]int{a, b}, Shadow: shadow}
		r := Fight(g.lines(a, b), &x.Film)
		x.Winner, x.Long = r.Win, int64(r.Ticks)*100
		if r.Win < 0 {
			x.Stars = [2]int{1, 1}
		} else {
			x.Stars[r.Win] = prizes[g.Round]
		}
		if shadow {
			x.Stars[1] = 0
		}
		g.Players[a].Stars += x.Stars[0]
		g.Players[b].Stars += x.Stars[1]
		g.Battles = append(g.Battles, x)
	}
	g.Phase = "fight"
}

func (g *Game) Next() {
	if g.Phase == "fight" && g.Round == Lair {
		g.lair()
		return
	}
	if g.Round == Rounds {
		g.Phase = "over"
		return
	}
	g.begin(g.Round + 1)
}

func (g *Game) Winners() (w []int) {
	top := -1
	for i, p := range g.Players {
		if p.Stars > top {
			top, w = p.Stars, nil
		}
		if p.Stars == top {
			w = append(w, i)
		}
	}
	return
}
