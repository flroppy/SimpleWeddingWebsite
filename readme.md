# Wedding Website

Self hosted wedding website with RSVP functionality.
Attempted to keep things simple stupid with eleventy as the static site generator with an express server for collecting form data.

![Example Screenshot](example.png)

## Quick Start

```bash
# Install dependencies
npm install

# Run local test server
# Note: This doesn't run the Express server for form submissions
npm start

# Build static site for hosting
npm run build

# Run local express server for debugging
npm run server

# Host production server (with RSVP functionality)
docker-compose up -d
```

## RSVP Functionality

The website includes an RSVP form that:
1. Collects guest's name, email, party size, and food choice
2. Saves submissions to a `submissions.txt` file and `submissions.csv` file
3. Sends you an email notification for each submission

## Registry Functionality

The registry page displays the contents of a CSV that is updated as people "claim" items. When an item is claimed an email is sent to you and the person that claimed it with the item information as well as where to send it to.

## Configuration

To enable email notifications, you need to set up environment variables for the email service:

1. Create a `.env` file in the root directory with the following variables:
```bash
   cp env.example .env
```

2. Update the SMTP settings according to your email provider's requirements
3. Add the email/name to go in the "from" line of the email as well as any emails you'd like to get BCC notifications.

You can also set the port docker will host this on.

### Customization

This was not put together in the most user friendly way! Since everyone will always want something completely different for their wedding I tried not to impose too much rigidity in the structure of things. These are all the things you should update as a minimum:

- The RSVP form is in `/src/_includes/rsvp.njk` and can be customized to add or modify fields as needed.
- All the email templates in `server.js`
- `src/index.md` to add the details for your guests.
- `config/registry.csv` to add you registry items.

### Testing

To test the RSVP functionality locally:
1. Build and run site: `npm run server`
2. Visit http://localhost:3000/ in your browser

## Shout Outs

This worked great for my wedding. I also set up an instance of [WeddingShare](https://github.com/Cirx08/WeddingShare) that worked great for everyone to share photos afterwards!
