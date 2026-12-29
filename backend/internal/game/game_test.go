package game

import (
	"math/rand/v2"
	"slices"
	"strconv"
	"sync"
	"testing"
)

// check looks for anything that must never happen, whoever plays.
func check(t *testing.T, g *Game) {
	t.Helper()
	for i := range g.Players {
		p := &g.Players[i]
		seen := map[int]bool{}
		if p.fielded() > caps[g.Round] {
			t.Fatalf("round %d: %d dragons on the board", g.Round, p.fielded())
		}
		for _, d := range p.Team {
			if d.At < 0 || d.At >= Slots+Bench || seen[d.At] || d.HP <= 0 {
				t.Fatalf("round %d: bad place %+v", g.Round, p.Team)
			}
			seen[d.At] = true
		}
		if p.Uses < 0 {
			t.Fatal("skill used too often")
		}
	}
}

func play(t *testing.T, heroes []int, rng *rand.Rand) *Match {
	m := &Match{Game: New(heroes, rng), Pace: 30, bot: Bot{Slip: 0.03}}
	m.enter(0, 0)
	for m.Phase != "over" {
		for i := range heroes {
			if m.Waiting(i) {
				m.Think(i, 0)
			}
			check(t, m.Game)
		}
	}
	return m
}

func TestWholeGamesAreFair(t *testing.T) {
	const games = 1500
	for _, n := range []int{2, 3, 4, 5, 6} {
		t.Run(strconv.Itoa(n)+" seats", func(t *testing.T) { t.Parallel(); fair(t, n, games) })
	}
}

func fair(t *testing.T, n, games int) {
	{
		var won, sat [6]float64
		var mu sync.Mutex
		var wg sync.WaitGroup
		for w := range 3 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				rng := rand.New(rand.NewPCG(uint64(n), uint64(w)))
				for range games / 3 {
					h := rng.Perm(6)[:n]
					win := play(t, h, rng).Winners()
					mu.Lock()
					for i, x := range h {
						sat[x]++
						if slices.Contains(win, i) {
							won[x] += float64(n) / float64(len(win))
						}
					}
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		for h := range won {
			won[h] = float64(int(100*won[h]/sat[h] + .5))
			if won[h] < 75 || won[h] > 128 {
				t.Errorf("%d seats: %s wins %.0f (100 fair)", n, Teams[h], won[h])
			}
		}
		t.Logf("%d seats, 100 fair: %v", n, won)
	}
}

func TestTheFilmTellsTheWholeFight(t *testing.T) {
	rng := rand.New(rand.NewPCG(3, 3))
	most := 0
	for range 2000 {
		var l [2][]Placed
		for s := range l {
			var c []Card
			for range 5 {
				c = append(c, Card{rng.IntN(12), 1 + rng.IntN(3)})
			}
			l[s] = sensible(c, rng)
		}
		var f Film
		r := Fight(l, &f)
		if q := Fight(l, nil); q != r {
			t.Fatal("watching changes the fight")
		}
		cell, hp := map[int]int{}, map[int]int{}
		for i, a := range f.Actors {
			cell[i], hp[i] = a.Cell, a.HP
		}
		for _, e := range f.Log {
			switch e[1] {
			case Move, Leap:
				cell[e[2]] = e[3]
			case Push:
				cell[e[3]] = e[4]
			case Life:
				hp[e[2]] = e[4]
			case Die:
				if hp[e[2]] != 0 {
					t.Fatal("died with health left")
				}
				delete(cell, e[2])
			}
			at := map[int]bool{}
			for _, c := range cell {
				if at[c] && e[1] != Die { // two on one cell
					t.Fatalf("two dragons share a cell after %v", e)
				}
				at[c] = true
			}
		}
		alive := [2]int{}
		for i := range cell {
			alive[f.Actors[i].Side]++
		}
		if r.Ticks < Limit && (r.Win == 0 && alive[1] > 0 || r.Win == 1 && alive[0] > 0) {
			t.Fatal("the loser still stands")
		}
		most = max(most, len(f.Log))
	}
	t.Log("longest film:", most, "events")
}

func TestMoves(t *testing.T) {
	g := New([]int{Ember, Nyx}, rand.New(rand.NewPCG(1, 1)))
	g.Phase, g.Round = "plan", 1
	p := &g.Players[0]
	for k := range 5 {
		g.add(p, Card{k, 1})
	}
	if p.fielded() != 3 || p.Team[3].At != Slots || p.Team[4].At != Slots+1 {
		t.Fatalf("places: %+v", p.Team)
	}
	a, b := p.Team[0], p.Team[3]
	if g.Move(0, b.ID, 14) == nil {
		t.Fatal("a fourth dragon entered a board for three")
	}
	must(g.Move(0, b.ID, a.At))
	if p.Team[3].At != a.At || p.Team[0].At != Slots {
		t.Fatal("no swap")
	}
	must(g.Move(0, b.ID, Slots+2))
	must(g.Move(0, a.ID, 14))
	if g.Move(0, a.ID, Slots+Bench) == nil || g.Move(0, 999, 3) == nil || g.Move(1, a.ID, 3) == nil {
		t.Fatal("impossible move")
	}
	g.add(p, Card{0, 1}) // merges with the first one, wherever it stands
	if i := p.at(a.ID); p.Team[i].Age != 2 || p.Team[i].At != 14 || len(p.Team) != 5 {
		t.Fatalf("merge: %+v", p.Team)
	}
	must(g.Use(0, p.Team[1].ID))
	if p.Team[1].Age != 2 || g.Use(0, p.Team[2].ID) == nil {
		t.Fatal("Ember grows one baby, once")
	}
	must(g.Free(0, p.Team[1].ID))
	if len(p.Team) != 4 {
		t.Fatal("not let go")
	}
}

func TestMergingStaysPut(t *testing.T) {
	g := New([]int{Ember, Nyx}, rand.New(rand.NewPCG(1, 1)))
	g.Phase, g.Round = "plan", 1
	p := &g.Players[0]
	g.add(p, Card{0, 1})
	must(g.Move(0, p.Team[0].ID, 26))
	g.add(p, Card{0, 1})
	if len(p.Team) != 1 || p.Team[0].Age != 2 || p.Team[0].At != 26 {
		t.Fatalf("moved by itself: %+v", p.Team)
	}
	g.add(p, Card{1, 1})
	must(g.Move(0, p.Team[1].ID, Slots))
	g.add(p, Card{1, 1})
	if len(p.Team) != 2 || p.Team[1].At >= Slots {
		t.Fatalf("left on the bench: %+v", p.Team)
	}
}

func TestShopAndSecrets(t *testing.T) {
	m := &Match{Game: New([]int{Marin, Nyx, Zephyr, Sylvan}, rand.New(rand.NewPCG(2, 2))), Pace: 30}
	m.begin(2)
	m.enter(0, 0)
	if m.Settle(0, 0) == nil {
		t.Fatal("ready before choosing")
	}
	if m.Use(0, 1) == nil {
		t.Fatal("frozen before choosing")
	}
	must(m.Reroll(0))
	if m.Reroll(0) == nil {
		t.Fatal("two rerolls")
	}
	must(m.Choose(0, 0, 0))
	if m.Choose(0, 1, 0) == nil {
		t.Fatal("two picks")
	}
	must(m.Use(0, 1))
	must(m.Use(1, -1))
	must(m.Use(2, -1))
	if m.Players[2].Left != 2 {
		t.Fatal("Zephyr takes one more")
	}
	v := m.View(0)
	if len(v.Players[2].Shop) > 0 || v.Players[1].Armed || v.Players[1].Uses != 3 || len(v.Casts) != 2 || len(v.Players[0].Shop) != 5 {
		t.Fatalf("a rival's secret shows: %+v", v.Players[1])
	}
	for _, d := range m.View(1).Players[0].Team {
		if d.At >= 0 {
			t.Fatal("a rival's place shows")
		}
	}
	m.Expire(m.Deadline) // everyone who has not chosen gets a dragon, then they fight
	if m.Phase != "fight" || len(m.Players[3].Team) != 1 || m.Players[2].Left != 0 || len(m.Players[2].Team) == 0 {
		t.Fatal(m.Phase, m.Players)
	}
	if !m.View(1).Players[1].Armed || len(m.View(0).Casts) != 3 {
		t.Fatal("skills are told once the fight begins")
	}
	kind := m.Players[0].Frozen.Kind
	m.forward(0)
	if m.Players[0].Frozen != nil || !slices.ContainsFunc(m.Players[0].Team, func(d Dragon) bool { return d.Kind == kind }) {
		t.Fatal("the frozen dragon did not come")
	}
}

func TestBehindGetsABetterShop(t *testing.T) {
	g := New([]int{0, 1, 2}, rand.New(rand.NewPCG(4, 4)))
	g.Players[0].Stars, g.Players[1].Stars = 3, 2
	g.begin(3)
	if len(g.Players[0].Shop) != 5 || len(g.Players[1].Shop) != 5 || len(g.Players[2].Shop) != 8 {
		t.Fatal("help goes to whoever is two stars behind")
	}
}

func TestShieldAndSwords(t *testing.T) {
	// Sylvan's shield turns a dragon's eye from its weaker neighbour, who stands just as near.
	front := func(kind, age, at int) Placed { return Placed{Card: Card{kind, age}, At: at} }
	film := &Film{}
	Fight([2][]Placed{{front(6+Earth, 3, 3), front(6+Water, 1, 4)}, {front(Water, 3, 3)}}, film)
	held := -1
	for _, e := range film.Log {
		if e[1] == Hold && e[2] == 0 {
			held = e[0]
		}
		if e[1] == Hit && e[2] == 2 && held >= 0 && e[0] > held && e[0] < held+15 && e[3] != 0 {
			t.Fatalf("at %d it hit %d though Sylvan held its eye since %d", e[0], e[3], held)
		}
	}
	if held < 0 {
		t.Fatal("Sylvan never hit")
	}
	// Zephyr alone with one enemy lands both swords on it.
	film = &Film{}
	Fight([2][]Placed{{front(6+Wind, 1, 3)}, {front(6+Water, 1, 3)}}, film)
	blows := map[int]int{}
	for _, e := range film.Log {
		if e[1] == Hit && e[2] == 0 {
			blows[e[0]]++
		}
	}
	if len(blows) == 0 {
		t.Fatal("Zephyr never hit")
	}
	for at, n := range blows {
		if n != 2 {
			t.Fatalf("%d blows at %d, not two", n, at)
		}
	}
}

func TestJumpersAreOutOfSight(t *testing.T) {
	for _, kind := range []int{Wind, 6 + Dark} {
		film := &Film{}
		Fight([2][]Placed{{{Card: Card{kind, 2}, At: 3}, {Card: Card{Earth, 3}, At: 10}}, {{Card: Card{Light, 2}, At: 24}, {Card: Card{Water, 2}, At: 17}}}, film)
		leapt, struck := false, false
		for _, e := range film.Log {
			leapt = leapt || e[1] == Leap && e[2] == 0
			if e[1] == Hit && e[3] == 0 {
				if e[0] < 15 {
					t.Fatalf("kind %d was hit at %d, while out of sight", kind, e[0])
				}
				struck = true
			}
		}
		if !leapt || !struck {
			t.Fatalf("kind %d: leapt %v, later hit %v", kind, leapt, struck)
		}
	}
}
