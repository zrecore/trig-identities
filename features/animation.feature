Feature: Lessons loop, and the scene redraws only when something moves

  Scenario: A lesson step keeps animating while it loops
    Given I open lesson chapter 4 step 1
    Then frames keep being drawn

  Scenario: Pausing stops all redraws
    Given I open lesson chapter 4 step 1
    When I click the 3D control "animate"
    Then no frames are drawn for 1 second

  Scenario: A still view draws no frames
    Given I am in the playground
    Then no frames are drawn for 1 second
