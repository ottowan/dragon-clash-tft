package game

// The rainbow dragon comes after round 4. Everyone fights it alone, on a board of their own, for a fighter and not for stars.
const (
	Boss      = 12 // its kind; it has no element, so no team is born better or worse against it
	Colour    = 6  // what stands for its element
	Lair      = 4  // the round after which it comes
	bossHP    = 1700.0
	bossPow   = 50.0
	bossReach = 2
	bossAt    = 10  // the middle of its second row
	charge    = 50  // ticks between two of its great moves
	half      = 0.8 // the share of its health that has to go for a better prize
)

// The great moves, one after another.
const (
	Flames = iota // on its target and everyone next to it
	Bolt          // on whoever stands farthest away
	Slam          // twice as hard on its target
)

// Hunt lets every team fight the boss.
func (g *Game) Hunt() {
	g.Battles = nil
	for i := range g.Players {
		p := &g.Players[i]
		p.fill(caps[g.Round])
		x := Battle{Seats: [2]int{i, -1}, Shadow: true}
		r := Fight([2][]Placed{g.line(i), {{Card: Card{Boss, 3}, At: bossAt}}}, &x.Film)
		x.Long, x.Share = int64(r.Ticks)*100, round(100*(1-r.Boss))
		if x.Winner = 0; r.Boss > 0 { // still standing, even if weaker, when time is up
			x.Winner, x.Share = 1, min(x.Share, 99)
		}
		g.Battles = append(g.Battles, x)
	}
	g.Phase = "hunt"
}

// lair clears the table for the boss.
func (g *Game) lair() {
	g.Phase, g.Battles, g.Casts = "lair", nil, nil
	for i := range g.Players {
		g.Players[i].Armed = false
	}
}

// loot offers the prizes: three fighters with a grown one among them, three babies, or a single one.
func (g *Game) loot() {
	g.Phase = "loot"
	for i, b := range g.Battles {
		p := &g.Players[i]
		n := 1
		if b.Share >= 100*half {
			n = 3
		}
		p.Shop, p.Left = []Offer{}, 1
		for k := range n {
			c := g.card(p.Team, 0, bias)
			c.Age = 1
			if k == 0 && b.Winner == 0 {
				c.Age = 2
			}
			p.Shop = append(p.Shop, offer(c))
		}
	}
}
