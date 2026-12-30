@a11y
Feature: Accessibility (WCAG 2.2 AA)
  The canvas is invisible to assistive technology, so every 3D control and every piece of on-screen information has
  a DOM counterpart, changes are announced, and motion respects the user's preference.

  Scenario Outline: No axe violations on every chapter
    Given I open lesson chapter <chapter> step 0
    Then the page has no axe violations

    Examples:
      | chapter |
      | 0       |
      | 1       |
      | 2       |
      | 3       |
      | 4       |
      | 5       |
      | 6       |

  Scenario: No axe violations in the playground
    Given I am in the playground
    And I have combined "sin" "×" "sec"
    Then the page has no axe violations

  Scenario: The whole lesson can be walked with the keyboard alone
    Given I open the lesson
    When I press "Next" with the keyboard until the playground opens
    Then the playground is open

  Scenario: Each step is announced
    Given I open the lesson
    When I press "Next"
    Then the live region announces "Chapter 00, Set up, step 2 of 4. Join the corners through the middle and write 1 at the center."

  Scenario: DOM focus lights the matching 3D control
    Given I open the lesson
    When I focus the "Next" button
    Then the 3D control "next" shows a focus ring

  Scenario: Reduced motion cuts instead of animating the camera
    Given the user prefers reduced motion
    And I open the lesson
    Then reduced motion is on
    When I open lesson chapter 4 step 0 in the same page
    Then the camera reaches its pose within one frame

  Scenario: 3D controls are at least 44 px
    Given I open the lesson
    Then every 3D control is at least 44 px tall
