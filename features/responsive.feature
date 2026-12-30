Feature: Responsive layout
  The lesson works from small phones to wide desktops without horizontal scrolling, and the camera refits.

  Scenario Outline: Usable at <width> × <height>
    Given the viewport is <width> × <height>
    And I open lesson chapter 2 step 2
    Then the page does not scroll horizontally
    And the 3D view is visible
    And the "Next" button is visible after scrolling to it
    And every 3D control is at least 44 px tall

    Examples:
      | width | height |
      | 320   | 640    |
      | 375   | 812    |
      | 768   | 1024   |
      | 1024  | 768    |
      | 1440  | 900    |
      | 2560  | 1440   |

  Scenario: The camera refits when the window changes shape
    Given the viewport is 1280 × 800
    And I open the lesson
    When the viewport changes to 320 × 900
    Then the camera moves back to fit the narrower view
