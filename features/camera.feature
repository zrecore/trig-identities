Feature: 3D camera: pan, zoom and rotate
  The learner can orbit, pan and zoom with the mouse, touch or keyboard, and reset to the authored view.

  Background:
    Given I open lesson chapter 4 step 1

  Scenario: Keyboard orbit, zoom and reset
    When I focus the 3D view
    And I press the key "ArrowLeft" 3 times
    Then the camera has moved
    When I press the key "+" 2 times
    Then the camera is closer than before
    When I press the key "0"
    Then the camera returns to the authored view

  Scenario: Mouse drag orbits and wheel zooms
    When I drag across the 3D view
    Then the camera has moved
    When I scroll the 3D view in
    Then the camera is closer than before

  Scenario: Reset view from the 3D control
    When I drag across the 3D view
    And I click the 3D control "reset-view"
    Then the camera returns to the authored view

  Scenario: Zoom stays within limits
    When I focus the 3D view
    And I press the key "-" 40 times
    Then the camera distance is at most the maximum
