@perf
Feature: Frame rate stays responsive
  Budgets are multiples of T, the measured frame interval (at least the 60 fps floor); see src/config/perfBudgets.ts.
  Runs skip on software adapters and record whether the shared-machine locks were held.

  Background:
    Given a real WebGPU adapter is required for timing
    And I open lesson chapter 4 step 1

  Scenario Outline: <scenario> stays within the frame budget
    When I sample frames while <scenario>
    Then dropped frames are at most 1 percent
    And the 95th percentile frame time is within 1.25 T
    And the 99th percentile frame time is within 2 T
    And the GPU time is within budget when it can be measured
    And no long task exceeds 50 ms

    Examples:
      | scenario                        |
      | idling with the prisms visible  |
      | orbiting the camera             |
      | zooming in and out              |
      | panning                         |
      | stepping through every chapter  |
      | scrubbing θ in value mode       |
      | resizing between orientations   |
      | combining in the playground     |

  Scenario: A step click shows its next frame quickly
    Then pressing "Next" shows the next frame within 100 ms
