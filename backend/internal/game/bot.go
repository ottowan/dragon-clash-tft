package game

import (
	"math/rand/v2"
	"slices"
)

// Bot plays by worth and by trying line-ups out. Slip makes its picks less exact.
type Bot struct{ Slip float64 }

var worth = [4]float64{0, 1, 2.15, 4.4}

func merge(t []Card) []Card {
again:
	for i := range t {
		for j := i + 1; j < len(t); j++ {
			if t[i] == t[j] && t[i].Age < 3 {
				t[i].Age++
				t = slices.Delete(t, j, j+1)
				goto again
			}
		}
	}
	return t
}

func (p *Player) cards() (c []Card) {
	for _, d := range p.Team {
		c = append(c, Card{d.Kind, d.Age})
	}
	return
}

// field chooses who fights (as bits), and what the whole roster is worth.
func field(t []Card, n, hero int) (int, float64) {
	best, top := 0, -1.0
	k := min(n, len(t))
	all := 0.0
	val := func(d Card) float64 {
		v := worth[d.Age]
		if d.Kind%6 == hero {
			v *= 1.08
		}
		return v
	}
	for _, d := range t {
		all += val(d)
	}
	for m := 0; m < 1<<len(t); m++ {
		c, v := 0, 0.0
		var e [6]int
		for i, d := range t {
			if m>>i&1 == 1 {
				c++
				v += val(d)
				e[d.Kind%6]++
			}
		}
		if c != k {
			continue
		}
		for _, x := range e {
			if x > 1 {
				v += 0.5
			}
		}
		if v > top {
			best, top = m, v
		}
	}
	return best, top + 0.3*(all-top)
}

func (p *Player) worst(n int) int {
	w, top := 0, -1.0
	c := p.cards()
	for i := range c {
		if _, v := field(slices.Delete(slices.Clone(c), i, i+1), n, p.Hero); v > top {
			w, top = i, v
		}
	}
	return w
}

func (p *Player) gain(c Card, n int) float64 {
	_, a := field(p.cards(), n, p.Hero)
	_, b := field(merge(append(p.cards(), c)), n, p.Hero)
	return b - a
}

func (b Bot) best(p *Player, from []Offer, n int, rng *rand.Rand) (int, float64) {
	at, top := -1, -1e9
	for i, o := range from {
		if o.By >= 0 {
			continue
		}
		if v := p.gain(Card{o.Kind, o.Age}, n) + rng.NormFloat64()*b.Slip; v > top {
			at, top = i, v
		}
	}
	return at, top
}

// Take picks one dragon, letting the least useful one go if there is no room.
func (b Bot) Take(g *Game, seat int) {
	p := &g.Players[seat]
	from := p.Shop
	if g.Phase == "draft" {
		from = g.Table
	}
	i, _ := b.best(p, from, caps[g.Round], g.rng)
	p.squeeze(Card{from[i].Kind, from[i].Age}, g.Round)
	must(g.Pick(seat, i))
}

// Plan does everything a bot does between two fights.
func (b Bot) Plan(g *Game, seat int) {
	p, n, rng := &g.Players[seat], caps[g.Round], g.rng
	for p.Left > 0 && !slices.ContainsFunc(p.Shop, func(o Offer) bool { return o.By >= 0 }) {
		var v []float64
		for _, o := range p.Shop {
			v = append(v, p.gain(Card{o.Kind, o.Age}, n))
		}
		slices.Sort(v)
		good := v[len(v)-1]+v[len(v)-2] >= 1.7*float64(p.Left)/2
		if p.Hero == Zephyr && p.Uses > 0 && (g.Round >= 6 || !good && p.Rerolls == 0) {
			must(g.Use(seat, -1))
		} else if !good && p.Rerolls > 0 {
			must(g.Reroll(seat))
		} else {
			break
		}
	}
	for p.Left > 0 {
		b.Take(g, seat)
	}
	late := func() bool { return Rounds-g.Round < p.Uses || g.Round >= 5 && rng.IntN(3) == 0 }
	if p.Uses > 0 {
		switch p.Hero {
		case Ember:
			id, top := -1, 0.0
			_, now := field(p.cards(), n, p.Hero)
			for i, d := range p.Team {
				if d.Age == 1 {
					c := p.cards()
					c[i].Age++
					if _, v := field(merge(c), n, p.Hero); v-now > top {
						id, top = d.ID, v-now
					}
				}
			}
			if id >= 0 && (top > 1.4 || g.Round >= 6) {
				must(g.Use(seat, id))
			}
		case Marin:
			if len(p.Shop) > 0 && g.Round < Rounds {
				if i, v := b.best(p, p.Shop, n, rng); v > 1.1 || g.Round >= 6 {
					must(g.Use(seat, i))
				}
			}
		case Sylvan:
			if g.Round >= 3 && (rng.IntN(2) == 0 || Rounds-g.Round < p.Uses) {
				must(g.Use(seat, -1))
			}
		case Sol, Nyx:
			if late() {
				must(g.Use(seat, -1))
			}
		}
	}
	b.stand(g, seat)
}

// stand lines the team up against guesses of how the rival may stand.
func (b Bot) stand(g *Game, seat int) {
	p, foe, n := &g.Players[seat], &g.Players[g.Foe[seat]], caps[g.Round]
	pick := func(p *Player) (idx []int, c []Card) {
		all := p.cards()
		m, _ := field(all, n, p.Hero)
		for i := range all {
			if m>>i&1 == 1 {
				idx, c = append(idx, i), append(c, all[i])
			}
		}
		return
	}
	kin := func(l []Placed, hero int) []Placed {
		for i := range l {
			if l[i].Kind%6 == hero {
				l[i].Bump = gift(hero, l[i].Age)
			}
		}
		return l
	}
	idx, mine := pick(p)
	_, theirs := pick(foe)
	var guess [4][]Placed
	for i := range guess {
		guess[i] = kin(sensible(theirs, g.rng), foe.Hero)
	}
	var best []Placed
	top := -1e9
	for k := range 14 {
		l := sensible(mine, g.rng)
		if k%4 == 3 {
			l = anywhere(mine, g.rng)
		}
		l = kin(l, p.Hero)
		v := 0.0
		for _, x := range guess {
			v += score(Fight([2][]Placed{l, x}, nil), 0)
		}
		if v > top {
			best, top = l, v
		}
	}
	bench := Slots
	for i := range p.Team {
		if k := slices.Index(idx, i); k >= 0 {
			p.Team[i].At = best[k].At
		} else {
			p.Team[i].At = bench
			bench++
		}
	}
}

func score(r Result, s int) float64 {
	v := 0.4
	if r.Win == s {
		v = 1
	} else if r.Win == 1-s {
		v = 0
	}
	return v + 1e-5*(r.Struck[s]-r.Struck[1-s])
}

// Peek makes the one move that helps most now that the rival is in sight.
func (b Bot) Peek(g *Game, seat int) {
	p, foe := &g.Players[seat], g.Foe[seat]
	id, to := -1, 0
	top := score(Fight(g.lines(seat, foe), nil), 0)
	for i := range p.Team {
		from := p.Team[i].At
		if from >= Slots {
			continue
		}
		for at := range Slots {
			if at == from {
				continue
			}
			j := p.on(at)
			p.Team[i].At = at
			if j >= 0 {
				p.Team[j].At = from
			}
			if v := score(Fight(g.lines(seat, foe), nil), 0); v > top {
				id, to, top = p.Team[i].ID, at, v
			}
			p.Team[i].At = from
			if j >= 0 {
				p.Team[j].At = at
			}
		}
	}
	if id >= 0 {
		must(g.Move(seat, id, to))
	}
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}
