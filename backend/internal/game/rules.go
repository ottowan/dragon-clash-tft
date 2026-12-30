// Package game holds the rules of Dragon Clash on a board: draft, shop, line-ups and skills.
package game

const (
	Rounds = 8
	Slots  = 28 // cells of one side, front row first
	Bench  = 5  // places 28-32
)

const (
	Ember = iota
	Marin
	Sylvan
	Zephyr
	Sol
	Nyx
)

var (
	// Teams are the six team skills, one for each element; their names double as the bots'.
	Teams  = [6]string{"ทีมไฟ", "ทีมน้ำ", "ทีมดิน", "ทีมลม", "ทีมแสง", "ทีมมืด"}
	uses   = [6]int{1, 1, 3, 1, 3, 3}
	caps   = [Rounds + 1]int{0, 3, 3, 4, 4, 4, 5, 5, 5}
	picks  = [Rounds + 1]int{0, 2, 1, 1, 1, 2, 1, 1, 1}
	prizes = [Rounds + 1]int{0, 1, 1, 1, 2, 2, 2, 2, 3}
	teen   = [Rounds + 1]float64{0, 0, 0, 0, .25, .25, .4, .4, .4}
	bump   = [4]float64{0, 20, 40, 60}                // extra health for fighters of the team's own element
	kin    = [6]float64{1.7, 1.4, 1.1, .85, 2.1, 1.4} // times this, which evens the teams out
	six    = map[int]float64{Zephyr: 1, Sol: 1.9}     // the same in a room of six, where wind won too little and light too much
)

const (
	bias   = .35 // chance that a shop card is of a kind already owned
	behind = 2   // stars behind the leader that bring a better shop
	extra  = 3   // more cards there
	lift   = .2  // and more teens
	ward   = .22 // Sylvan's shield
	daze   = 30  // ticks Nyx stops the strongest rival for
	mend   = .25 // Sol's light, a share of everyone's health
	dusk   = .12 // the same late in a big room, where it would win too much
)

// kinship is what the extra health of a team is multiplied by.
func kinship(hero, seats int) float64 {
	if k, ok := six[hero]; ok && seats == 6 {
		return k
	}
	return kin[hero]
}

// gift is the extra health a team gives a fighter of its own element.
func (p *Player) gift(age int) float64 { return bump[age] * p.kin }

// light is the share Sol's light heals.
func light(seats, round int) float64 {
	if seats >= 5 && round >= 7 {
		return dusk
	}
	return mend
}

// Shared tells whether a round's dragons are drafted from one table.
func Shared(round int) bool { return round == 1 || round == 5 }
