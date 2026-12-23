# Backend

## Tech Stack
Runs in a Docker container. PostgreSQL, Node.js, express API

## Data
Project
    {
        id
        title
        description
        image -> image.id (optional)
    }
Journal 
    {
        id
        project_id -> Project.project_id
        title
        description (two sentences)
        text (max of about 2000 characters)
        image -> image.id (optional)
    }
Article
    {
        id
        title
        description(1-5 sentences)
        text_address (points to local storage of full article)
        m-m (relationship)
            images -> image.id
    }
image 
    {
        id
        img_addr (local address of full image)
    }
subscriber 
    {
        id
        name (optional)
        email (required)
    }
Following 
    {
        subscriber_id -> subscriber.id
        project_id -> project.id
    }
Admin (manually inserted through an ssh connection to the DB)

## Admin Login
Single login user who creates the username and password through a direct SSH
connection into the server. Created through a script in the backend. When ran
twice it will overwrite the older admin username and password.

## Emailing service
Will send an email with a notification of any new articles, or of any projects
that they are following. Email provider for sending is tbd.

## Images
Checked on upload to make sure they are images and not malware before storage.
Stored locally to the server that is hosting, within the docker
container/volume.

## Statistics 
Pull the number of people that have visited the sites, and the number of robots
that have visited the sites. What are the most popular projects. 
