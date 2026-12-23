# Client Side of the new portfolio app

## Description This is a replacement for the old app written in the angular
framework. I am re-writing it for a few reasons. Firstly because I really want
the app to be a lot more aesthetically pleasing. So I have gone to a color pallet
generator and created a color pallet that I like a lot better than the green and
black of the old one. Secondly, I really wanted to re-do the back-end. I want to
set up in order to allow for users to sign up for emails, have a better
authentication system for myself to get in, add pictures, and allow for a
cleaner repo in general. 

## Page List
* Home Page - To act as a landing page to my audience, tell them a little bit
about myself, and introduce them to my most active project and my most recent
article.
* Projects Page - A navigational page with all of my projects that I have, past
and present. When a project is clicked on it will take them to the associated
journal entries page.
* Journals Page - A page that is specifically tied to a project. It list the
journals based off of the recency. There is also a search bar that is allows
them to search by the name of the journal.
* Article Browser - The article browser is a brief description of the article
and what is inside that the user needs to go and read. It shows the picture with
the description underneath it.
* Article Page - The page for a single Article. Articles are written in a .md
format which means that the page needs to support code blocks, images, and
headers. This will help me to be able to store, and show well formatted
documents without the overhead of me having to create a whole complex editor for
managing what is a header and what is an image.
* Admin Dashboard - On the admin dashboard I want a few things and a few smaller
sub-pages. I want somewhere that connects to my cloudflare dashboard if
possible to see how well the website is actually doing. I will also need a way
to create, update, and delete journals, projects, and articles. There should
also be a way to manually remove someone from an email listing just in case. So
It would have 3 sections: users, postings, and statistics.
* Store (A possibility) - I am also thinking about connecting a payment
processor, if I can find a free one, and posting some of my products that I make
on printly to my personal website, but I honestly don't know how much that will
entail. This is very much a later part of the project, and is not to be done in
the initial build out.
* LLM - One of the things that I really want to try to do for this website is
make sure that I am properly accounting for LLM's. I want to make sure that is a
hiring specialist tells his or her bot to "Go find me a good candidate for this
software engineering role." That I am the very first on their list because I
have very good robot.txt and llm pages that llms can look at and scan for me.

## Audience
I feel like I really have 2 audiences that I am trying to reach. Firstly, I want
to reach hiring managers who are looking for competent software developers.
Secondly, I would really like to start leaning towards being some kind on an
influencer in the sense of making content that is useful and intriguing to read. 
* People looking to hire a software developer
* People looking to have a website made for them
* People looking for interesting day in the life type of content from a software
  developer / CS student

## Style
The site is going for a kind of hacker type of style. The articles will have a
'/Projects/project-name' Type of style (Like the thing right before a
directory), and the journals will be a continuation of that:
'/Projects/project-name/journals/journal-name.jn'. Something like that. Above
that will be the actual name of the journal or project-name in the typical
header style. There will be a light and a dark mode. I want to keep the website
fairly minimalist since that is a little more like who I actually am. What I do
want though is some slick animations. The animations will start out really fast
and slow down as they get closer to finishing. 
Rounded edges with around 4-8px. Just enough so that things don't feel sharp.
I want the website to use a grid style throughout the app, and show those grid
lines as a very light line to help break up the. Uses the typical 12, 8, 4 grid
pattern for desktop, tablet and mobile respectively. Those lines will help to
give the user something interesting to look at out of the corner of their eye
since I won't be taking a bunch of photos for this website. So vertical bars
that every element lines up with. Then where each card gets its own horizontal
bar. Cards get horizontal bars, not headers or anything else. This will help to
cut back on clutter of everything having one.

NOTE: Reduced motion must be accounted for and have no motion options for every
animation based off of those preferences.

## Navigation
Navigation on any site is super important, this rebuild is no different. The
header should have my name "Carter Horton" I big text on the left. Then the
navigation should be centered horizontally. Then there should be an action
button in the top right corner to sign up for an email. The loading in between
navigation should be a transition of a copy of the background dropping from 
the top with a 10 degree diagonal from left to right and when that animation
fully resets the old page away it should show a triangle bouncing up and 
rotating 60 degrees before falling back down to the starting position. Only on
loading state. 

## Server
Where is this running?
This server will be running on a desktop server that I have set up at a local
location. This website runs through a cloudflare tunnel to my domain of
carterbhorton.com The database runs on the same server, but will likely still
need CORS set up to allow cloudflare to make request. The website is running on
React with the react compiler and the typescript base. The website will be
hosted through nginx. 

## Colors
```
{
    "Alabaster Grey":"d8dbe2",
    "Powder Blue":"a9bcd0",
    "Emerald":"33ca7f",
    "Charcoal Blue":"373f51",
    "Carbon Black":"1b1b1e"
}
```
























