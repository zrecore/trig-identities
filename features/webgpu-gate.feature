Feature: WebGPU is required, WebGL is never used
  The lesson renders only on WebGPU. Without it the learner gets a clear explanation and every identity as text.

  Scenario: The scene runs on a real WebGPU adapter
    Given I open the lesson
    Then the scene reports a WebGPU adapter
    And no WebGL context was created

  Scenario: A browser without WebGPU
    Given the browser has no WebGPU
    When I open the app without waiting for the scene
    Then I see the "WebGPU required" screen saying "does not support WebGPU"
    And all 27 identities are listed as text
    And no WebGL context was created

  Scenario: WebGPU without an adapter
    Given the browser offers WebGPU but no adapter
    When I open the app without waiting for the scene
    Then I see the "WebGPU required" screen saying "no graphics adapter"
    And no WebGL context was created
