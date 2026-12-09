export interface FormState { name: string; type: string; date: string; budget: string; guests: string; duration_hours: string; venue: string; resources: string; volunteers: string; constraints: string }
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const EVENT_TYPES = ["College Workshop", "College Hackathon", "Birthday Celebration", "Cultural Fest", "Club Meetup", "Other"];
export const blankForm = (): FormState => ({ name: "", type: EVENT_TYPES[0], date: inDays(21), budget: "", guests: "", duration_hours: "", venue: "", resources: "", volunteers: "", constraints: "" });

export const PRESETS = [
  { id: "workshop", title: "College Workshop", budget: 15000, guests: 100, color: "var(--lime)", form: { name: "Intro to Generative AI Workshop", type: "College Workshop", budget: "15000", guests: "100", duration_hours: "6", venue: "College seminar hall", volunteers: "8", resources: "Projector, sound system, Wi-Fi", constraints: "Lunch included; certificates for all attendees" } },
  { id: "hackathon", title: "College Hackathon", budget: 50000, guests: 150, color: "var(--violet)", form: { name: "CodeSprint 12-Hour Hackathon", type: "College Hackathon", budget: "50000", guests: "150", duration_hours: "12", venue: "Computer science block labs", volunteers: "15", resources: "Labs with power strips, Wi-Fi", constraints: "Meals and snacks for all; prizes for top 3 teams" } },
  { id: "birthday", title: "Birthday Celebration", budget: 10000, guests: 40, color: "var(--pink)", form: { name: "Aarav's 8th Birthday", type: "Birthday Celebration", budget: "10000", guests: "40", duration_hours: "4", venue: "Community hall", volunteers: "4", resources: "", constraints: "Kid-friendly menu; return gifts for every child" } },
];
export const presetForm = (id: string): FormState => ({ ...blankForm(), ...PRESETS.find((p) => p.id === id)!.form });
