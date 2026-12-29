package room

import (
	"fmt"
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
			if _, _, e := s.Enter(strings.ToLower(code), Profile{Avatar: 3}); e == "" {
				mu.Lock()
				in++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	r := s.rooms[code]
	heroes := map[int]bool{}
	for _, x := range r.Seats {
		heroes[x.Avatar] = true
	}
	if in != 5 || len(heroes) != 6 {
		t.Fatal(in, heroes)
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
	if _, _, e := s.Enter(code, Profile{}); e != "started" {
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
		if !s.Connect(x, "queue", fmt.Sprintf("token-number-%012d", i), Profile{Pace: 15}) {
			t.Fatal("queue")
		}
		c = append(c, x)
	}
	if len(s.rooms) != 1 || len(s.queue) != 1 || c[0].room == nil || c[6].room != nil {
		t.Fatal(len(s.rooms), len(s.queue))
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
