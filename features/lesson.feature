Feature: The lesson teaches the hexagon chapter by chapter
  Chapters 00 to 06 follow the mnemonic: set up, reciprocals, quotients, products, Pythagorean, exam use, quick test.

  Scenario: Set up builds the hexagon and its labels
    Given I open the lesson
    Then the chapter tag reads "• 00 / SET UP"
    And the hexagon is drawn to stage 1 with no labels
    When I press "Next" 3 times
    Then all corner labels are shown

  Scenario: Opposite corners multiply to one
    Given I open lesson chapter 1 step 1
    Then the equations include "sin θ × cosec θ = 1"
    And the equations include "sin θ = 1 / cosec θ"
    And the edges "one-sin" and "one-cosec" are highlighted

  Scenario: Going either way round gives the same corner
    Given I open lesson chapter 2 step 2
    Then the equations include "tan θ = sin θ / cos θ"
    And the equations include "tan θ = sec θ / cosec θ"
    And an arc runs counter-clockwise from "tan"

  Scenario: Every corner is the product of its neighbours
    Given I open lesson chapter 3 step 1
    Then the equations include "sin θ = tan θ cos θ"
    And the nodes "sin", "tan" and "cos" are emphasized

  Scenario: The three Pythagorean identities are not in the formula booklet
    Given I open lesson chapter 4 step 4
    Then the equations include "sin² θ + cos² θ = 1"
    And the equations include "tan² θ + 1 = sec² θ"
    And the equations include "1 + cot² θ = cosec² θ"
    And the booklet callout surrounds 3 equations
    And the triangles "sin-cos", "tan-one" and "one-cot" are shaded

  Scenario: The exam example turns into a quadratic
    Given I open lesson chapter 5 step 3
    Then the equations include "sec² x + sec x − 2 = 0"
    And the equations include "(sec x + 2)(sec x − 1) = 0"

  Scenario: Stepping past the last chapter opens the playground
    Given I open lesson chapter 6 step 2
    When I press "Next"
    Then the playground is open

  Scenario: The 3D Next button advances the lesson
    Given I open the lesson
    When I click the 3D control "next"
    Then I am on chapter 0 step 1

  Scenario: A shared link reopens the same step
    Given I open lesson chapter 4 step 1
    When I reload the page
    Then I am on chapter 4 step 1
