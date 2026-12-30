package room

import (
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"
)

var id int

func act(s *Store, c *Client, a Action) {
	id++
	a.RequestID = fmt.Sprint(id)
	s.Act(c, a)
}

func join(t *testing.T, s *Store, code string, p Profile) (*Client, string) {
	t.Helper()
	p.Name = "Mage"
	code, tok, e := s.Enter(code, p)
	c := NewClient()
	if e != "" || !s.Connect(c, code, tok, p) {
		t.Fatal("join", e)
	}
	return c, code
}

func TestLobby(t *testing.T) {
	s := NewStore()
	a, code := join(t, s, "", Profile{Avatar: 3})
	if s.Connect(NewClient(), code, "bad", Profile{}) {
		t.Fatal("wrong token got in")
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	in := 0
	for range 12 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, _, e := s.Enter(strings.ToLower(code), Profile{Name: "Mage", Avatar: 3}); e == "" {
				mu.Lock()
				in++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	r := s.rooms[code]
	for _, x := range r.Seats {
		if x.Avatar != 3 {
			t.Fatal("did not get the team they chose")
		}
	}
	if in != 5 || len(r.Seats) != 6 {
		t.Fatal(in, len(r.Seats))
	}
	act(s, a, Action{Type: "leave"})
	if len(r.Seats) != 5 || r.host() != 0 {
		t.Fatal("leave")
	}
}

func TestStartNeedsReadyFriendsAndHost(t *testing.T) {
	s := NewStore()
	a, code := join(t, s, "", Profile{})
	b, _ := join(t, s, code, Profile{})
	r := s.rooms[code]
	act(s, a, Action{Type: "start"})
	act(s, b, Action{Type: "bot"})
	if r.g != nil || len(r.Seats) != 2 {
		t.Fatal("started early or a guest added a bot")
	}
	act(s, a, Action{Type: "bot"})
	act(s, a, Action{Type: "bot"})
	act(s, a, Action{Type: "unbot", Index: 2})
	act(s, a, Action{Type: "unbot", Index: 1}) // a person cannot be removed as a bot
	act(s, b, Action{Type: "ready"})
	act(s, b, Action{Type: "start"})
	if r.g != nil || len(r.Seats) != 3 {
		t.Fatal(len(r.Seats))
	}
	act(s, a, Action{Type: "start"})
	if r.g == nil || len(r.g.Players) != 3 {
		t.Fatal("did not start")
	}
	if _, _, e := s.Enter(code, Profile{Name: "Mage"}); e != "started" {
		t.Fatal(e)
	}
}

func TestAWholeRound(t *testing.T) {
	s := NewStore()
	a, code := join(t, s, "", Profile{})
	b, _ := join(t, s, code, Profile{})
	act(s, b, Action{Type: "ready"})
	act(s, a, Action{Type: "start"})
	g := s.rooms[code].g
	c := []*Client{a, b}
	turn, phase := g.Turn(), g.PhaseID
	act(s, c[1-turn], Action{Type: "pick", Index: 0, PhaseID: phase})
	act(s, c[turn], Action{Type: "pick", Index: 0, PhaseID: phase - 1})
	act(s, c[turn], Action{Type: "pick", Index: 99, PhaseID: phase})
	act(s, c[turn], Action{Type: "done", PhaseID: phase})
	if g.PhaseID != phase {
		t.Fatal("a wrong move counted")
	}
	for k := 0; g.Phase == "draft"; k++ {
		act(s, c[g.Turn()], Action{Type: "pick", Index: k, PhaseID: g.PhaseID})
	}
	d := g.Players[0].Team[0]
	act(s, a, Action{Type: "move", Index: d.ID, To: 14, PhaseID: g.PhaseID})
	if g.Players[0].Team[0].At != 14 {
		t.Fatal("move")
	}
	act(s, a, Action{Type: "done", PhaseID: g.PhaseID})
	act(s, a, Action{Type: "move", Index: d.ID, To: 0, PhaseID: g.PhaseID})
	if g.Phase != "plan" || g.Players[0].Team[0].At != 14 {
		t.Fatal("moved after being ready, or did not wait for the other")
	}
	act(s, b, Action{Type: "done", PhaseID: g.PhaseID})
	if g.Phase != "fight" || len(g.Battles) != 1 {
		t.Fatal(g.Phase)
	}
	act(s, a, Action{Type: "done", PhaseID: g.PhaseID})
	act(s, b, Action{Type: "done", PhaseID: g.PhaseID})
	if g.Phase != "plan" || g.Round != 2 {
		t.Fatal(g.Phase, g.Round)
	}
}

func TestSoloPlaysToTheEndAndAgain(t *testing.T) {
	for bots := 1; bots <= 5; bots++ {
		s := NewStore()
		a, code := join(t, s, "", Profile{Bots: bots})
		go func() {
			for range a.Out {
			}
		}()
		r := s.rooms[code]
		if r.g == nil || len(r.Seats) != bots+1 {
			t.Fatal("solo starts at once")
		}
		for k := 0; r.g.Phase != "over"; k++ {
			if k > 3000 {
				t.Fatal("never ends")
			}
			now := r.g.Deadline
			for i, x := range r.Seats {
				if x.Bot && r.g.Waiting(i) {
					r.g.Think(i, now)
				}
			}
			r.g.Expire(max(now, r.g.Deadline))
		}
		if len(r.g.View(0).Winners) == 0 {
			t.Fatal("no winner")
		}
		before := r.g.PhaseID
		act(s, a, Action{Type: "rematch"})
		if r.g == nil || r.g.Phase == "over" || r.g.PhaseID <= before {
			t.Fatal("rematch")
		}
	}
}

func TestQueueMatchesPlayers(t *testing.T) {
	s := NewStore()
	var c []*Client
	for i := range 7 {
		x := NewClient()
		if !s.Connect(x, "queue", fmt.Sprintf("token-number-%012d", i), Profile{Name: "Mage", Avatar: 2, Pace: 15}) {
			t.Fatal("queue")
		}
		c = append(c, x)
	}
	if len(s.rooms) != 1 || len(s.queue) != 1 || c[0].room == nil || c[6].room != nil {
		t.Fatal(len(s.rooms), len(s.queue))
	}
	for _, x := range c[0].room.Seats {
		if x.Avatar != 2 {
			t.Fatal("the queue changed somebody's team")
		}
	}
}

func TestBotsDrawTheirTeams(t *testing.T) {
	first, changed := map[int]int{}, 0
	for range 600 {
		s := NewStore()
		a, code := join(t, s, "", Profile{Avatar: 5, Bots: 2})
		r := s.rooms[code]
		teams := func() [2]int {
			x, y := r.Seats[1], r.Seats[2]
			if !x.Bot || !y.Bot || r.Seats[0].Avatar != 5 || x.Avatar == 5 || y.Avatar == 5 || x.Avatar == y.Avatar {
				t.Fatal("two of one team, or somebody lost their seat")
			}
			return [2]int{x.Avatar, y.Avatar}
		}
		old := teams()
		first[old[0]]++
		r.g.Phase = "over"
		act(s, a, Action{Type: "rematch"})
		if teams() != old {
			changed++
		}
	}
	for e := range 5 {
		if first[e] < 70 || first[e] > 170 { // 120 is fair
			t.Fatalf("not drawn evenly: %v", first)
		}
	}
	if changed < 500 {
		t.Fatal("the same bots come back after a game")
	}
}

func TestEveryoneMayPlayTheSameTeam(t *testing.T) {
	s := NewStore()
	a, code := join(t, s, "", Profile{Avatar: 1})
	b, _ := join(t, s, code, Profile{Avatar: 4})
	r := s.rooms[code]
	act(s, b, Action{Type: "hero", Index: 1})
	act(s, b, Action{Type: "hero", Index: 6})
	act(s, a, Action{Type: "bot"})
	if r.Seats[1].Avatar != 1 || r.Seats[2].Avatar == 1 {
		t.Fatal(r.Seats[1].Avatar, r.Seats[2].Avatar)
	}
	act(s, b, Action{Type: "ready"})
	act(s, a, Action{Type: "start"})
	if r.g == nil || r.g.Players[0].Hero != 1 || r.g.Players[1].Hero != 1 {
		t.Fatal("did not start with the same team twice")
	}
}

func TestPublicRoomsAreListed(t *testing.T) {
	s := NewStore()
	codes := func() (c []string) {
		for _, l := range s.List() {
			c = append(c, l.Code)
		}
		return
	}
	join(t, s, "", Profile{})                      // private
	join(t, s, "", Profile{Public: true, Bots: 2}) // already playing
	if l := codes(); len(l) != 0 {
		t.Fatal(l)
	}
	a, one := join(t, s, "", Profile{Public: true, Avatar: 5})
	_, two := join(t, s, "", Profile{Public: true})
	b, _ := join(t, s, two, Profile{Avatar: 3})
	if l := codes(); !slices.Equal(l, []string{two, one}) {
		t.Fatal("the fullest comes first", l)
	}
	if l := s.List()[1]; l.Host != "Mage" || l.Pace != 30 || !slices.Equal(l.Teams, []int{5}) {
		t.Fatal(l)
	}
	act(s, b, Action{Type: "public"}) // a guest cannot hide the room
	act(s, a, Action{Type: "public"})
	if l := codes(); !slices.Equal(l, []string{two}) {
		t.Fatal(l)
	}
	act(s, a, Action{Type: "public"})
	s.Disconnect(a)
	if l := codes(); !slices.Equal(l, []string{two}) {
		t.Fatal("nobody is there", l)
	}
	for range 4 {
		join(t, s, two, Profile{})
	}
	if l := codes(); len(l) != 0 {
		t.Fatal("full", l)
	}
}

func TestANameIsNeeded(t *testing.T) {
	s := NewStore()
	for _, name := range []string{"", "   "} {
		if _, _, e := s.Enter("", Profile{Name: name}); e != "invalid" {
			t.Fatal(e)
		}
		if s.Connect(NewClient(), "queue", "token-number-000000000001", Profile{Name: name}) {
			t.Fatal("queued without a name")
		}
	}
}
