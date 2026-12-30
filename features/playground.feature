Feature: Playground: combine identities on the 3D model
  Every corner is sinᵃθ·cosᵇθ, so multiplying adds lattice vectors and dividing subtracts them. The learner combines
  corners freely and sees where the result lands, why, and that the numbers agree.

  Background:
    Given I am in the playground

  Scenario: Corners two apart multiply to the corner between them
    When I combine "tan" "×" "cos"
    Then the result node "sin" is lit
    And the equations include "tan θ × cos θ = sin θ"
    And the rule is "product"

  Scenario: Adjacent corners divide by going round
    When I combine "sin" "÷" "cos"
    Then the result node "tan" is lit
    And the rule is "quotient"

  Scenario: Opposite corners multiply to one
    When I combine "cos" "×" "sec"
    Then the result node "one" is lit
    And the rule is "reciprocal"

  Scenario: A combination off the hexagon lands on a ghost node
    When I combine "sin" "×" "sin"
    Then the result is off the hexagon at lattice point (2, 0)
    And the equations include "sin θ × sin θ = sin² θ"

  Scenario: Checking an identity with numbers
    Given I have combined "sin" "×" "sec"
    When I set θ to 30 degrees
    Then the numeric check reads "0.500 × 1.155 = 0.577"

  Scenario: A false claim gets a counterexample
    Given I have combined "sin" "×" "cos"
    When I use it as the left side and build "tan" as the right side
    And I check the claim
    Then the verdict is "False" with a counterexample

  Scenario: A true claim is confirmed
    Given I have combined "sin" "×" "sec"
    When I use it as the left side and build "tan" as the right side
    And I check the claim
    Then the verdict is "True"

  Scenario: Undo and redo
    Given I have combined "sin" "÷" "cos"
    When I press "Undo"
    Then the chain reads "sin θ = sin θ"
    When I press "Redo"
    Then the chain reads "sin θ / cos θ = tan θ"

  Scenario: Picking corners by clicking them in 3D
    When I click the 3D node "tan"
    And I click the 3D control "op-mul"
    And I click the 3D node "cos"
    Then the result node "sin" is lit

  Scenario: Selecting a Pythagorean triangle shows its tiles
    When I select the triangle "sin² + cos² = 1²"
    Then the triangle "sin-cos" is shaded
    And the equations include "sin² θ + cos² θ = 1"

  Scenario Outline: Every action works without a pointer
    When I combine "<a>" "<op>" "<b>" with the keyboard
    Then the live region announces "<spoken>"

    Examples:
      | a   | op | b     | spoken                                                          |
      | sin | ×  | cosec | sine theta times cosecant theta equals one, by the reciprocal rule |
      | sin | ÷  | cos   | sine theta over cosine theta equals tangent theta, by the going round rule |

  Scenario: Subtracting builds a sum that collapses by a Pythagorean triangle
    When I build "1 − sin × sin"
    Then the equations include "1 − sin θ × sin θ = cos² θ"
    And the rule is "pythagorean"
    And the triangle "sin-cos" is shaded

  Scenario: A sum that does not collapse shows its conjugate form
    When I build "1 + sin"
    Then the equations include "1 + sin θ = cos² θ / (1 − sin θ)"
    And the equations include "(1 + sin θ)(1 − sin θ) = cos² θ"
    And the rule is "conjugate"

  Scenario: Values show exact forms alongside decimals at special angles
    When I set θ to 30 degrees
    Then the corner values include "sin = 1 / 2 ≈ 0.500"
    And the corner values include "sec = 2√3 / 3 ≈ 1.155"

  Scenario: The triangle view collapses when tapped
    When I click the 3D control "pip"
    Then the triangle view is collapsed
