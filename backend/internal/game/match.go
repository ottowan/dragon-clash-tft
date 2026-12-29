package game

import (
	secure "crypto/rand"
	"encoding/binary"
	"math/rand/v2"
	"slices"
)

// Paces are the seconds a draft pick may take. Planning gets a little more.
var Paces = []int{15, 30, 60}

// Match is a game on the clock.
type Match struct {
	*Game
	Pace     int
	PhaseID  int64 // goes up with every draft pick and phase, so late clicks can be told apart
	Deadline int64
	Ready    int64 // when the screen has shown what just happened
	Start    int64 // when this phase began; fights are timed from here
	Done     []bool
	bot      Bot
}

const (
	choosing = 20000 // to take a power card, or a prize
	placing  = 30000 // to stand up against the boss
	planning = 20000 // more time than a pick: shop, line-up and skill
	linger   = 12000 // how long the result of a fight may stay up
	casting  = 1700  // how long a hero acts out a skill; the screen shows it a little shorter
	drawing  = 4300  // the pick order is drawn on the screen before the first pick; nobody's time runs meanwhile
	entrance = 1400  // both teams walk in before the first blow
)

func Random() *rand.Rand {
	var b [16]byte
	if _, err := secure.Read(b[:]); err != nil {
		panic(err)
	}
	return rand.New(rand.NewPCG(binary.LittleEndian.Uint64(b[:8]), binary.LittleEndian.Uint64(b[8:])))
}

func NewMatch(heroes []int, pace int, now, id int64) *Match {
	m := &Match{Game: New(heroes, Random()), Pace: pace, PhaseID: id, bot: Bot{Slip: 0.15}}
	m.enter(now, drawing)
	return m
}

func (m *Match) enter(now, pause int64) {
	m.PhaseID++
	m.Start = now
	m.Ready = now + pause
	m.Deadline = m.Ready + int64(m.Pace)*1000
	m.Done = make([]bool, len(m.Players))
	switch m.Phase {
	case "power", "loot":
		m.Deadline = m.Ready + choosing
	case "lair":
		m.Deadline = m.Ready + placing
	case "plan":
		m.Deadline += planning
	case "fight", "hunt":
		// Skills kept secret until now are acted out before the fight.
		if slices.ContainsFunc(m.Players, func(p Player) bool { return p.Armed }) {
			m.Start += casting
		}
		m.Start += entrance
		long := int64(0)
		for _, b := range m.Battles {
			long = max(long, b.Long)
		}
		m.Deadline = m.Start + long + linger
	}
}

func (m *Match) Choose(seat, i int, now int64) error {
	draft := m.Phase == "draft"
	if !draft && m.Done[seat] {
		return ErrMove
	}
	if err := m.Pick(seat, i); err != nil {
		return err
	}
	if draft {
		m.enter(now, 700)
	} else if m.Phase == "loot" {
		return m.Settle(seat, now)
	}
	return nil
}

// Empower takes a power card, which is all there is to do then.
func (m *Match) Empower(seat, i int, now int64) error {
	if err := m.Game.Empower(seat, i); err != nil {
		return err
	}
	return m.Settle(seat, now)
}

// Settle marks a seat as done, and moves on once everyone is.
func (m *Match) Settle(seat int, now int64) error {
	if m.Phase == "draft" || m.Phase == "over" || m.Done[seat] || m.Players[seat].Left > 0 || len(m.Players[seat].Hand) > 0 {
		return ErrMove
	}
	m.Done[seat] = true
	if !slices.Contains(m.Done, false) {
		m.forward(now)
	}
	return nil
}

func (m *Match) forward(now int64) {
	switch m.Phase {
	case "power":
		for i := range m.Players {
			if len(m.Players[i].Hand) > 0 {
				m.bot.Empower(m.Game, i)
			}
		}
		m.stock()
		m.enter(now, 600)
		return
	case "plan":
		for i := range m.Players {
			for m.Players[i].Left > 0 { // time ran out before choosing; no skill is spent for a person
				m.bot.Take(m.Game, i)
			}
		}
		m.Lock()
		m.Clash()
	case "lair":
		m.Hunt()
	case "hunt":
		m.loot()
		m.enter(now, 600)
		return
	case "loot":
		for i := range m.Players {
			if m.Players[i].Left > 0 {
				m.bot.Take(m.Game, i)
			}
		}
		m.Next()
		m.enter(now, 1200)
		return
	default:
		m.Next()
		m.enter(now, 1200)
		return
	}
	m.enter(now, 0)
}

// Waiting tells whether the game wants something from this seat.
func (m *Match) Waiting(seat int) bool {
	return m.Turn() == seat || m.Phase != "draft" && m.Phase != "over" && !m.Done[seat]
}

// Think lets the bot act for a seat the game waits for.
func (m *Match) Think(seat int, now int64) {
	switch m.Phase {
	case "draft":
		m.bot.Take(m.Game, seat)
		m.enter(now, 700)
		return
	case "power":
		m.bot.Empower(m.Game, seat)
	case "plan":
		m.bot.Plan(m.Game, seat)
	case "lair":
		m.bot.Lair(m.Game, seat)
	case "loot":
		m.bot.Take(m.Game, seat)
	}
	must(m.Settle(seat, now))
}

// Expire acts when time is up.
func (m *Match) Expire(now int64) bool {
	if m.Phase == "over" || now < m.Deadline {
		return false
	}
	if m.Phase == "draft" {
		m.bot.Take(m.Game, m.Turn())
		m.enter(now, 700)
	} else {
		m.forward(now)
	}
	return true
}

type View struct {
	Players                         []Player
	Round, Rounds, Prize, Cap       int
	Phase                           string
	Table                           []Offer
	Order                           []int
	At, Turn                        int
	Foe                             []int
	Battles                         []Battle
	Casts                           []Cast
	Done                            []bool
	Winners                         []int
	PhaseID, Deadline, Ready, Start int64
	Pace                            int
}

// View is everything seat i may know. Rivals' dragons are public, but not where they stand or what their shop holds.
func (m *Match) View(i int) View {
	v := View{Round: m.Round, Rounds: Rounds, Prize: prizes[m.Round], Cap: caps[m.Round], Phase: m.Phase, Table: append([]Offer{}, m.Table...),
		Order: append([]int{}, m.Order...), At: m.At, Turn: m.Turn(), Foe: slices.Clone(m.Foe), Battles: []Battle{}, Casts: []Cast{},
		Done: slices.Clone(m.Done), Winners: []int{}, PhaseID: m.PhaseID, Deadline: m.Deadline, Ready: m.Ready, Start: m.Start, Pace: m.Pace}
	secret := func(j int) bool { return j != i && m.Players[j].Armed && m.Phase == "plan" }
	for j, p := range m.Players {
		p.Team = append([]Dragon{}, p.Team...)
		p.Shop = append([]Offer{}, p.Shop...)
		if j != i {
			p.Shop, p.Left, p.Rerolls, p.Frozen, p.Hand = []Offer{}, 0, 0, nil, []int{}
			if m.Phase == "power" && m.Done[j] { // told once everyone has chosen
				p.Powers = p.Powers[:len(p.Powers)-1]
			}
			if secret(j) { // nobody is warned of a skill that waits
				p.Armed = false
				p.Uses++
			}
			for k := range p.Team {
				p.Team[k].At = -1
			}
			slices.SortStableFunc(p.Team, func(a, b Dragon) int { return (b.Age-a.Age)*100 + a.Kind - b.Kind })
		}
		v.Players = append(v.Players, p)
	}
	for _, b := range m.Battles { // only one's own fight is watched
		if b.Seats[0] != i && (b.Shadow || b.Seats[1] != i) {
			b.Film = Film{Actors: []Actor{}, Log: [][6]int{}}
		}
		v.Battles = append(v.Battles, b)
	}
	for _, c := range m.Casts {
		if !secret(c.Seat) {
			v.Casts = append(v.Casts, c)
		}
	}
	if m.Phase == "over" {
		v.Winners = m.Winners()
	}
	return v
}
