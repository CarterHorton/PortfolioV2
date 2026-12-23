export const SITE_URL = "https://carterbhorton.com";

export const profile = {
	name: "Carter Horton",
	role: "Software developer and computer science student",
	school: "College of the Ozarks",
	email: "carterbhortoncbh@gmail.com",
	github: "https://github.com/CarterHorton",
	intro: "I build websites, run the server they live on, and write about what I learn along the way.",
	about: [
		"I'm a computer science major at College of the Ozarks. I've loved programming since I was around 12, and I do it often enough, and enjoy the struggle enough, to want it as a full-time job.",
		"Away from the keyboard I ride mountain bikes and write novels. I've finished two books and I'm working on a third.",
	],
	skills: [
		{
			name: "Website development",
			summary: "Full websites, from the layout down to the database and the server they run on.",
			tools: ["TypeScript", "React", "Angular", "Node.js", "Express", "PostgreSQL", "HTML", "CSS"],
		},
		{
			name: "Servers and deployment",
			summary: "This site runs on a desktop server I set up myself, behind a Cloudflare tunnel.",
			tools: ["Linux", "Docker", "nginx", "Cloudflare"],
		},
		{
			name: "Hardware tinkering",
			summary: "Taking things apart, putting them back together, and finding out what they can do.",
			tools: ["Home server"],
		},
	],
};
