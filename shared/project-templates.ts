import { blankDraft, type DraftData } from "./project-drafts.ts";
export const projectTemplates = [
  {
    id: "blank",
    name: "Start from scratch",
    category: "YOUR OWN SCOPE",
    description:
      "Define a fixed agreement for the work you already have in mind.",
    data: blankDraft(),
  },
  {
    id: "website",
    name: "Website development",
    category: "BUILD & HANDOFF",
    description: "Two stages for a website build and a documented handoff.",
    data: {
      ...blankDraft(),
      title: "Website development",
      scope:
        "Build the agreed website pages using the supplied design and content.",
      exclusions: "Brand design, paid assets, ongoing hosting and maintenance.",
      deliverables:
        "Source repository, deployed preview and setup instructions.",
      stages: [
        {
          name: "Website build",
          amount: "",
          duration: "7",
          checklist:
            "Agreed pages match the supplied design\nNavigation and forms work in the agreed browsers",
        },
        {
          name: "Testing & handoff",
          amount: "",
          duration: "3",
          checklist:
            "Agreed issues are resolved\nSource and setup instructions are delivered",
        },
      ],
    },
  },
  {
    id: "mvp",
    name: "MVP development",
    category: "PLAN · BUILD · DELIVER",
    description:
      "Three stages with explicit acceptance for a focused first release.",
    data: {
      ...blankDraft(),
      title: "MVP development",
      scope:
        "Implement the core user journey and features listed in the agreed specification.",
      exclusions:
        "Additional features, paid integrations, ongoing operations and maintenance.",
      deliverables:
        "Versioned source, working preview, test results and handoff notes.",
      stages: [
        {
          name: "Foundation",
          amount: "",
          duration: "5",
          checklist:
            "Agreed data model and application structure are implemented\nCore screens can be reviewed",
        },
        {
          name: "Core workflow",
          amount: "",
          duration: "10",
          checklist:
            "The specified user journey works end to end\nAcceptance scenarios pass",
        },
        {
          name: "Release & handoff",
          amount: "",
          duration: "3",
          checklist:
            "Release can be reproduced from the fixed source version\nSetup and operational notes are delivered",
        },
      ],
    },
  },
  {
    id: "api",
    name: "API integration",
    category: "CONNECT & VERIFY",
    description:
      "Two stages for integration, error handling and reproducible tests.",
    data: {
      ...blankDraft(),
      title: "API integration",
      scope:
        "Integrate the named API endpoints and the agreed request and response flows.",
      exclusions:
        "Third-party service fees, undocumented endpoints and ongoing vendor support.",
      deliverables:
        "Integration source, configuration instructions and test cases.",
      stages: [
        {
          name: "Integration",
          amount: "",
          duration: "5",
          checklist:
            "Specified endpoints are connected\nExpected authentication and error cases are handled",
        },
        {
          name: "Verification & docs",
          amount: "",
          duration: "2",
          checklist:
            "Agreed integration tests pass\nConfiguration and handoff documentation are delivered",
        },
      ],
    },
  },
] satisfies {
  id: string;
  name: string;
  category: string;
  description: string;
  data: DraftData;
}[];
