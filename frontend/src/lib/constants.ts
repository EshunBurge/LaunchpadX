export const SKILLS = ['Web development','JavaScript','TypeScript','Python','Machine learning','Data science','Cybersecurity','Cloud','UI/UX design','Accessibility','Robotics','Hardware','Networking','Research','Product management','Leadership','Mobile development','Entrepreneurship'];
export const INTERESTS = ['AI','Software engineering','Cybersecurity','Data','Product','Design','Startups','Robotics','Web','Cloud','Open source','Research'];
export const GOALS = ['Find a mentor','Mentor others','Project partners','Research partners','Job opportunities','Meet peers'];
export const HELP_AREAS = ['Career advice','Code review','Resume feedback','Interview practice','Design feedback','Research guidance','Founding a company','Getting started in tech'];
export const CAREER_STAGES = ['Exploring tech','Student','Early career','Mid career','Senior','Leadership','Founder'];
export const POST_TYPES = ['TEXT','PROJECT','ACHIEVEMENT','QUESTION','DISCUSSION','ANNOUNCEMENT'] as const;
export const OPP_CATEGORIES = ['INTERNSHIP','ENTRY_LEVEL','FULL_TIME','PART_TIME','FREELANCE','SCHOLARSHIP','HACKATHON','CONFERENCE','EVENT','MENTORSHIP_PROGRAM'] as const;
export const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replaceAll('_', ' ');
