@visual
Feature: Visual baselines
  Key frames per chapter, compared against baselines recorded on the same machine and Chrome version.

  Scenario Outline: Chapter <chapter> step <step> looks as recorded
    Given the user prefers reduced motion
    And I open lesson chapter <chapter> step <step>
    Then the 3D view matches the baseline "chapter-<chapter>-step-<step>"

    Examples:
      | chapter | step |
      | 0       | 3    |
      | 1       | 1    |
      | 2       | 2    |
      | 3       | 1    |
      | 4       | 4    |
      | 5       | 3    |
      | 6       | 0    |

  Scenario: The playground with an off-hexagon result looks as recorded
    Given the user prefers reduced motion
    And I open the playground link "v1/p/sin*sin/t30"
    Then the 3D view matches the baseline "playground-sin-sin"
