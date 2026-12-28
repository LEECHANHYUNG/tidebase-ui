import type { Preview } from "@storybook/react-vite";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@tidebase-ui/react/styles.css";
import "./preview.css";

const preview: Preview = {
  // Shows every story in both themes at once, so neither is forgotten.
  decorators: [
    (Story) => (
      <>
        {["light", "dark"].map((theme) => (
          <section key={theme} aria-label={theme} data-theme={theme}>
            <Story />
          </section>
        ))}
      </>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    a11y: { options: { rules: { "target-size": { enabled: true } } } },
  },
};

export default preview;
