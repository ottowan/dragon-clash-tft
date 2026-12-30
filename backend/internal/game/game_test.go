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

func TestSharedTeamsPlayToTheEnd(t *testing.T) {
	rng := rand.New(rand.NewPCG(6, 6))
	for hero := range 6 {
		for n := 2; n <= 6; n++ {
			play(t, slices.Repeat([]int{hero}, n), rng)
		}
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
	g.begin(4)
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

func TestOneWaterFighterFreezes(t *testing.T) {
	for _, kind := range []int{Water, 6 + Water} {
		film := &Film{}
		Fight([2][]Placed{{{Card: Card{kind, 2}, At: 3}}, {{Card: Card{Earth, 3}, At: 3}}}, film)
		first, froze := -1, []int{}
		for _, e := range film.Log {
			if e[1] == Hit && e[2] == 0 && first < 0 {
				first = e[0]
			}
			if e[1] == Hold && e[2] == 0 && e[5] == 3 {
				froze = append(froze, e[0])
				if e[4] != 10 {
					t.Fatalf("kind %d froze for %d ticks, not a second", kind, e[4])
				}
			}
		}
		if len(froze) != 1 || froze[0] != first {
			t.Fatalf("kind %d: first blow at %d, froze at %v", kind, first, froze)
		}
	}
}

func TestRoomsOfSixHaveTheirOwnBonus(t *testing.T) {
	health := func(heroes ...int) int {
		g := New(heroes, rand.New(rand.NewPCG(1, 1)))
		g.Phase = "plan"
		p := &g.Players[0]
		g.add(p, Card{p.Hero, 1})
		plain, _ := stats(Card{p.Hero, 1})
		return p.Team[0].HP - plain
	}
	if a, b := health(Zephyr, 0, 1, 2, 4), health(Zephyr, 0, 1, 2, 4, 5); a != 20 || b != 24 { // times the wind dragon's 1.18
		t.Fatal("wind", a, b)
	}
	if a, b := health(Sol, 0, 1, 2, 3), health(Sol, 0, 1, 2, 3, 5); a != 34 || b != 30 { // times the light dragon's 0.8
		t.Fatal("light", a, b)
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

func TestPowerCards(t *testing.T) {
	m := &Match{Game: New([]int{Ember, Nyx}, rand.New(rand.NewPCG(5, 5))), Pace: 30}
	for i := range m.Players {
		m.Phase = "plan"
		m.add(&m.Players[i], Card{Wind, 1})
	}
	m.begin(3)
	m.enter(0, 0)
	p := &m.Players[0]
	if m.Phase != "power" || len(p.Hand) != 3 || p.Hand[0]/4 != 0 || p.Hand[1]/4 != 1 || p.Hand[2]/4 != 2 || len(p.Shop) > 0 {
		t.Fatalf("%s %+v", m.Phase, p)
	}
	if m.Settle(0, 0) == nil || m.Empower(0, 3, 0) == nil || m.Reroll(0) == nil {
		t.Fatal("went on without a card")
	}
	old := slices.Clone(p.Hand)
	must(m.Swap(0))
	if m.Swap(0) == nil || slices.ContainsFunc(p.Hand, func(x int) bool { return slices.Contains(old, x) }) {
		t.Fatal("changed once, for three others:", old, p.Hand)
	}
	if v := m.View(1); len(v.Players[0].Hand) > 0 {
		t.Fatal("a rival's hand shows")
	}
	p.Hand[2] = Friend
	must(m.Empower(0, 2, 0))
	if m.Empower(0, 0, 0) == nil || len(m.View(1).Players[0].Powers) != 0 || len(m.View(0).Players[0].Powers) != 1 {
		t.Fatal("one card each, and secret until everyone has chosen")
	}
	m.Players[1].Hand[0], m.Players[1].Hand[1], m.Players[1].Hand[2] = Twin, Twin, Twin
	m.Expire(m.Deadline) // time is up: the other one gets a card too
	if m.Phase != "plan" || len(p.Team) != 2 || len(p.Shop) != 5 || len(m.Players[1].Shop) != 5 || !slices.Equal(m.View(0).Players[1].Powers, []int{Twin}) {
		t.Fatalf("%s %+v", m.Phase, m.Players)
	}
	p.Powers = append(p.Powers, Double)
	m.begin(6)
	m.stock()
	if p.Left != 2 || m.Players[1].Left != 1 {
		t.Fatal("no second pick")
	}
	for range 200 { // late in the game nothing for the shop, and nothing twice
		p.Powers, p.Hand = []int{Rage, Friend}, []int{}
		m.begin(6)
		for k, x := range p.Hand {
			if x < 0 || x >= Twin || x == Rage || slices.Index(p.Hand, x) != k {
				t.Fatal(p.Hand)
			}
		}
	}
}

func TestPowersInAFight(t *testing.T) {
	one := func(kind, at, power int, bump float64) Placed {
		return Placed{Card: Card{kind, 1}, At: at, Powers: 1 << power, Bump: bump}
	}
	begin := func(l ...Placed) Actor {
		f := &Film{}
		Fight([2][]Placed{l, {one(Earth, 3, Powers, 0)}}, f)
		return f.Actors[0]
	}
	if a := begin(one(Earth, 3, Shell, 0)); a.Shield != 10 {
		t.Fatal("shield", a)
	}
	if a := begin(one(Earth, 3, Bond, 0), one(6+Earth, 20, Bond, 0)); a.HP != 112 {
		t.Fatal("pair", a)
	}
	four := []Placed{one(Earth, 3, Rainbow, 0), one(Fire, 20, Rainbow, 0), one(Water, 22, Rainbow, 0), one(Dark, 24, Rainbow, 0)}
	if a, b := begin(four...), begin(four[:3]...); a.HP != 112 || b.HP != 100 {
		t.Fatal("four elements", a, b)
	}
	// The blows of one against a rival who stands next to it.
	blows := func(us, them Placed) (at, x []int) {
		f := &Film{}
		Fight([2][]Placed{{us}, {them}}, f)
		for _, e := range f.Log {
			if e[1] == Hit && e[2] == 0 {
				at, x = append(at, e[0]), append(x, e[4])
			}
		}
		return
	}
	foe := one(6+Water, 3, Powers, 0) // earth loses to nobody here but beats water
	_, plain := blows(one(Earth, 3, Powers, 0), foe)
	if _, x := blows(one(Earth, 3, Blood, 1), foe); x[0] <= plain[0] {
		t.Fatal("own element", plain, x)
	}
	if _, x := blows(one(Earth, 3, Rage, 0), one(6+Dark, 3, Powers, 0)); x[0] != 20 || x[len(x)-1] != 26 {
		t.Fatal("below half health", x)
	}
	if at, _ := blows(one(Earth, 3, Haste, 0), one(6+Light, 3, Powers, 0)); at[1]-at[0] != 9 { // water would freeze it
		t.Fatal("faster", at)
	}
	if _, x := blows(one(Earth, 3, Powers, 0), one(6+Water, 3, Front, 0)); x[0] >= plain[0] {
		t.Fatal("front row", plain, x)
	}
	wind := one(Wind, 3, Powers, 0) // wind beats earth, fire beats wind
	_, weak := blows(wind, one(6+Fire, 3, Powers, 0))
	wind.Powers = 1 << Brave
	if _, x := blows(wind, one(6+Fire, 3, Powers, 0)); x[0]*2 < weak[0]*3-2 {
		t.Fatal("weaker element", weak, x)
	}
}

func TestTheBossComesAfterRoundFour(t *testing.T) {
	rng := rand.New(rand.NewPCG(8, 8))
	m := &Match{Game: New([]int{Sylvan, Nyx, Sol}, rng), Pace: 30, bot: Bot{Slip: 0.03}}
	m.enter(0, 0)
	bots := func() {
		phase := m.PhaseID
		for i := range m.Players {
			if m.PhaseID == phase && m.Waiting(i) {
				m.Think(i, 0)
			}
			check(t, m.Game)
		}
	}
	for m.Phase != "lair" {
		if m.Phase == "over" || m.Round > Lair {
			t.Fatal("no boss")
		}
		bots()
	}
	stars, uses := []int{}, []int{}
	for _, p := range m.Players {
		stars, uses = append(stars, p.Stars), append(uses, p.Uses)
	}
	if m.Round != Lair || m.Use(0, -1) == nil || m.Pick(0, 0) == nil || m.Reroll(0) == nil {
		t.Fatal("team skills and shops are closed for the boss")
	}
	d := m.Players[0].Team[0]
	to := 27
	if d.At == to {
		to = 26
	}
	must(m.Move(0, d.ID, to))
	bots()
	if m.Phase != "hunt" || len(m.Battles) != 3 {
		t.Fatal(m.Phase)
	}
	for i, b := range m.Battles {
		if b.Seats != [2]int{i, -1} || len(b.Actors) == 0 || b.Share < 0 || b.Share > 100 || (b.Winner == 0) != (b.Share == 100) {
			t.Fatalf("%+v", b)
		}
		if v := m.View(i); len(v.Battles[i].Log) == 0 || len(v.Battles[(i+1)%3].Log) > 0 {
			t.Fatal("one sees one's own fight only")
		}
	}
	m.Battles[0].Winner, m.Battles[0].Share = 0, 100
	m.Battles[1].Winner, m.Battles[1].Share = 1, 80
	m.Battles[2].Winner, m.Battles[2].Share = 1, 79
	m.forward(0)
	for i, want := range [][]int{{2, 1, 1}, {1, 1, 1}, {1}} {
		var got []int
		for _, o := range m.Players[i].Shop {
			got = append(got, o.Age)
		}
		if m.Phase != "loot" || !slices.Equal(got, want) {
			t.Fatal(m.Phase, i, got)
		}
	}
	if m.Settle(0, 0) == nil || len(m.View(1).Players[0].Shop) > 0 {
		t.Fatal("a prize has to be taken, and is nobody else's business")
	}
	m.Expire(m.Deadline)
	if m.Phase != "draft" || m.Round != Lair+1 {
		t.Fatal(m.Phase, m.Round)
	}
	for i, p := range m.Players {
		if p.Stars != stars[i] || p.Uses != uses[i] || p.Armed {
			t.Fatal("the boss gives no stars and costs no skill")
		}
	}
}

func TestTwinBringsAMerge(t *testing.T) {
	g := New([]int{0, 1}, rand.New(rand.NewPCG(4, 4)))
	share := func(round int, powers ...int) (n int) {
		g.Round = round
		p := &g.Players[0]
		p.Powers = powers
		p.Team = []Dragon{{ID: 1, Kind: Wind, Age: 2}, {ID: 2, Kind: Dark, Age: 3}}
		for range 2000 {
			g.deal(p)
			if len(p.Shop) != 5 {
				t.Fatal(len(p.Shop))
			}
			if slices.ContainsFunc(p.Shop, func(o Offer) bool { return o.Kind == Wind && o.Age == 2 }) {
				n++
			}
		}
		return
	}
	// No grown ones are dealt in round 3, so whatever merges here comes from the card.
	if n := share(3); n != 0 {
		t.Fatal(n)
	}
	if n := share(3, Twin); n < 1400 || n > 1600 {
		t.Fatal("three times out of four in round 3:", n)
	}
	if n := share(4, Twin); n != 2000 {
		t.Fatal("always later:", n)
	}
	g.Players[0].Team = nil
	g.deal(&g.Players[0]) // nobody to merge with
}

func TestTheLightHealsOnce(t *testing.T) {
	team := func(kind int, m float64) (l []Placed) {
		for at := range 4 {
			l = append(l, Placed{Card: Card{kind, 2}, At: at + 1, Mend: m})
		}
		return
	}
	film := &Film{}
	Fight([2][]Placed{team(6+Wind, mend), team(6+Earth, 0)}, film)
	hp, full := map[int]int{}, map[int]int{}
	for i, a := range film.Actors {
		hp[i], full[i] = a.HP, a.HP
	}
	blessed, healed := 0, 0
	for _, e := range film.Log {
		switch e[1] {
		case Life:
			hp[e[2]] = e[4]
		case Bless:
			blessed++
			if film.Actors[e[2]].Side != 0 || 2*hp[e[2]] > full[e[2]] {
				t.Fatal("the light came to the wrong team or too early")
			}
		case Heal:
			healed++
			if film.Actors[e[3]].Side != 0 || e[4] > round(mend*float64(full[e[3]])) {
				t.Fatal(e)
			}
		}
	}
	if blessed != 1 || healed == 0 || healed > 4 {
		t.Fatal(blessed, healed)
	}
}

func TestTheLightIsWeakerLateInBigRooms(t *testing.T) {
	for seats := 2; seats <= 6; seats++ {
		for round := 1; round <= 8; round++ {
			g := New([]int{Sol, 0, 1, 2, 3, 5}[:seats], rand.New(rand.NewPCG(5, 5)))
			g.Round = round
			g.Players[0].Armed = true
			g.Players[0].Team = []Dragon{{ID: 1, Kind: Wind, Age: 1, At: 2}}
			want := .25
			if seats > 4 && round > 6 {
				want = .12
			}
			if l := g.line(0); len(l) != 1 || l[0].Mend != want {
				t.Fatal(seats, round, l)
			}
		}
	}
}

func TestTheGreatMoves(t *testing.T) {
	film := &Film{}
	stout := func(at int) Placed { return Placed{Card: Card{Earth, 1}, At: at, Bump: 3000} }
	Fight([2][]Placed{{stout(3), stout(24)}, {{Card: Card{Boss, 3}, At: bossAt}}}, film)
	seen, last := [3]int{}, -1
	for _, e := range film.Log {
		if e[1] == Great {
			if e[5] != last && e[5] != (last+1)%3 {
				t.Fatal("out of order")
			}
			last = e[5]
			seen[last]++
		}
		if e[1] == Push && e[3] == 3 {
			t.Fatal("the boss was pushed")
		}
	}
	if seen[Flames] == 0 || seen[Bolt] == 0 || seen[Slam] == 0 {
		t.Fatal(seen)
	}
}
