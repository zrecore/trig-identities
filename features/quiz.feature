Feature: Quick test
  The learner answers with the hexagon: pick the corner that the combination lands on.

  Scenario: A wrong answer then the right one
    Given I open lesson chapter 6 step 0
    Then the equations include "sin θ × sec θ = ?"
    When I answer "cosec"
    Then the live region announces "Not quite: cosec. Try again."
    When I answer "tan"
    Then the live region announces "Correct: tan."

  Scenario: Answering by clicking a 3D corner
    Given I open lesson chapter 6 step 1
    When I click the 3D node "sin"
    Then the live region announces "Correct: sin."
