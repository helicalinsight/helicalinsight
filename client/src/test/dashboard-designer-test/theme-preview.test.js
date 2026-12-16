import { render, screen } from "@testing-library/react";
import ThemePreview from "../../components/hi-dashboard-designer/components/theme-preview";

describe("ThemePreview", () => {
  it("shows a chart, filter, summary header and actions for a theme", () => {
    const { container } = render(<ThemePreview themeRef="Corporate Pro" />);

    expect(screen.getByTestId("dashboard-theme-preview")).toBeInTheDocument();
    expect(screen.getByText("Sample Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Summary")).toBeInTheDocument();
    expect(
      screen.getByText("Sample spend is trending up across regions this quarter.")
    ).toBeInTheDocument();
    expect(screen.getByText("Revenue Trend")).toBeInTheDocument();
    expect(screen.getByText("Bookings")).toBeInTheDocument();
    expect(screen.getByText("Category Split")).toBeInTheDocument();
    expect(screen.getByText("Meeting Date")).toBeInTheDocument();
    expect(container.querySelectorAll(".preview-chart-bar")).toHaveLength(5);
    expect(container.querySelector(".preview-line-chart")).toBeInTheDocument();
    expect(container.querySelector(".preview-donut")).toBeInTheDocument();
    // The dashboard page itself shows the theme outer border.
    expect(container.querySelector(".dashboard-theme-preview-canvas").style.border).toContain("solid");
  });

  it("renders a neutral preview when no theme is selected", () => {
    const { container } = render(<ThemePreview themeRef="" />);

    const pageHeader = container.querySelector(".dashboard-theme-preview-page-header");
    expect(pageHeader).toBeInTheDocument();
    expect(pageHeader).toHaveTextContent("Sample Dashboard");
    // Tile headings stay visible even when no theme is selected.
    expect(screen.getByText("Revenue Trend")).toBeInTheDocument();
    expect(screen.getByText("Bookings")).toBeInTheDocument();
    expect(screen.getByText("Category Split")).toBeInTheDocument();
  });
});
