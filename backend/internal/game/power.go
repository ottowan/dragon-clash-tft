package game

import (
	"slices"
)

// Power cards last until the end of the game. Everyone chooses one of three before rounds 3 and 6.
// Four are for the fight, four for elements, four for the shop.
const (
	Shell   = iota // the whole team begins with a shield
	Rage           // whoever is below half health hits harder
	Front          // the front row takes less damage
	Haste          // faster blows at the start of a fight
	Blood          // the team's own element hits harder
	Rainbow        // four elements on the board make everyone stronger
	Bond           // whoever has a pair bonus gets more health
	Brave          // blows against the stronger element lose less
	Twin           // a card in the shop that merges with a fighter of ours
	Double         // one more pick from the shop of round 6
	Eye            // more teens in the shop
	Friend         // a baby of a kind not yet owned, drawn at once
	Powers
)

const (
	shell   = .1
	rage    = 1.3
	front   = .85
	haste   = 1.15
	hasty   = 50 // ticks
	blood   = 1.15
	rainbow = 1.12
	bond    = 1.12
	brave   = 1
	twin    = .75 // the chance of it in round 3, where a merge weighs most; later it is sure
	double  = 6   // the round of the second pick
	eye     = .15
)

// Empowered tells whether power cards are chosen before a round.
func Empowered(round int) bool { return round == 3 || round == 6 }

func (p *Player) has(power int) bool { return slices.Contains(p.Powers, power) }

// mask is every power of a player as bits, for the fight.
func (p *Player) mask() (m int) {
	for _, x := range p.Powers {
		m |= 1 << x
	}
	return
}

// hand deals three powers: one of each group, or none for the shop when few rounds are left to use it.
func (g *Game) hand(p *Player) {
	groups := []int{0, 1, 2}
	if g.Round > 3 {
		groups = []int{0, 0, 1}
	}
	old := p.Hand
	p.Hand = []int{}
	for _, group := range groups {
		at, seen := -1, true
		for _, k := range g.rng.Perm(4) {
			x := group*4 + k
			if p.has(x) || slices.Contains(p.Hand, x) {
				continue
			}
			if again := slices.Contains(old, x); at < 0 || seen && !again { // rather one that was not there before
				at, seen = x, again
			}
		}
		p.Hand = append(p.Hand, at)
	}
}

// Swap changes the three cards on offer, once in a game.
func (g *Game) Swap(seat int) error {
	p := &g.Players[seat]
	if g.Phase != "power" || p.Swaps == 0 || len(p.Hand) == 0 {
		return ErrMove
	}
	p.Swaps--
	g.hand(p)
	return nil
}

// Empower takes one of the cards on offer.
func (g *Game) Empower(seat, i int) error {
	p := &g.Players[seat]
	if g.Phase != "power" || i < 0 || i >= len(p.Hand) {
		return ErrMove
	}
	p.Powers = append(p.Powers, p.Hand[i])
	p.Hand = []int{}
	return nil
}

// friend brings a baby of a kind the team does not have.
func (g *Game) friend(p *Player) {
	c := Card{Age: 1}
	for _, c.Kind = range g.rng.Perm(12) {
		if !slices.ContainsFunc(p.Team, func(d Dragon) bool { return d.Kind == c.Kind }) {
			break
		}
	}
	p.squeeze(c, g.Round)
	g.add(p, c)
}

// dress gives a line-up what its owner's team and powers add.
func (p *Player) dress(l []Placed) []Placed {
	m := p.mask()
	for i := range l {
		l[i].Powers = m
		if l[i].Kind%6 == p.Hero {
			l[i].Bump = gift(p.Hero, l[i].Age)
		}
	}
	return l
}

// Empower tries the cards out against the other teams. What a shop card is worth cannot be seen in a fight.
func (b Bot) Empower(g *Game, seat int) {
	p, n := g.Players[seat], caps[g.Round]
	_, mine := p.line(n)
	at, top := 0, -1e9
	type pair struct{ us, them []Placed }
	var tries []pair
	for j := range g.Players {
		if j == seat {
			continue
		}
		foe := &g.Players[j]
		_, theirs := foe.line(n)
		for range 12 / (len(g.Players) - 1) {
			tries = append(tries, pair{sensible(mine, g.rng), foe.dress(sensible(theirs, g.rng))})
		}
	}
	own := p.Powers
	rate := func(powers []int) (v float64) {
		q := p
		q.Powers = powers
		for _, x := range tries {
			v += score(Fight([2][]Placed{q.dress(x.us), x.them}, nil), 0)
		}
		return v / float64(len(tries))
	}
	plain := rate(own)
	for i, x := range p.Hand {
		v := plain + .06
		if x < Twin {
			v = rate(append(slices.Clone(own), x))
		}
		if v += g.rng.NormFloat64() * .05; v > top {
			at, top = i, v
		}
	}
	must(g.Empower(seat, at))
}

// line is who a player would send to the board: their places in the team, and what they are.
func (p *Player) line(n int) (idx []int, c []Card) {
	all := p.cards()
	m, _ := p.field(all, n)
	for i := range all {
		if m>>i&1 == 1 {
			idx, c = append(idx, i), append(c, all[i])
		}
	}
	return
}
