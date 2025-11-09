const express = require('express');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const csvParser = require('csv-parser');
const nodemailer = require('nodemailer');
const nunjucks = require('nunjucks');

const app = express();
const PORT = 3000;

// Middleware to parse URL-encoded form data
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '_site')));

// Configure nodemailer with generic SMTP
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.example.com',
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
    auth: {
        user: process.env.EMAIL_USER || 'your-email@example.com',
        pass: process.env.EMAIL_PASS || 'your-password'
    }
});

// Regsitry
// In-memory registry for the sake of simplicity.
let registry = [];

// Read the CSV and load into memory
fs.createReadStream('config/registry.csv')
    .pipe(csvParser())
    .on('data', (row) => {
        registry.push(row);
    })
    .on('end', () => {
        console.log('CSV file successfully processed');
    });

// Set up Nunjucks for templating
nunjucks.configure('src/live', {
    autoescape: true,
    express: app,
});

// Route to display the registry
app.get('/registry', (req, res) => {
    const sortedRegistry = sortRegistry(registry); // Sort the registry
    res.render('registry.njk', {
        registry: sortedRegistry
    });
});

// Endpoint for marking items as purchased
app.post('/mark-as-purchased', (req, res) => {
    const {
        item_name,
        name,
        email
    } = req.body;

    // Find the item in the registry
    const item = registry.find(i => i.item_name === item_name);

    const options = {
        root: path.join(__dirname)
    };

    if (!item) {
        return res.status(404).send('Item not found');
    }

    // Check if the item is already claimed
    if (item.claimed === 'true') {
        return res.status(400).send('This item has already been claimed.');
    }

    // Mark the item as claimed
    item.claimed = 'true';

    // Send confirmation email
    sendRegistryConfirmation(name, email, item);

    // Save the updated registry back to the CSV
    saveRegistry();

    res.sendFile('./_site/successful_claim/index.html', options);
});

// Function to save the registry back to the CSV file
function saveRegistry() {
    const header = ['item_name', 'price', 'description', 'claimed', 'store', 'link', 'photo'];
    const rows = registry.map(item => [item.item_name, item.price, item.description, item.claimed, item.store, item.link, item.photo]);

    const csvContent = [header, ...rows].map(e => e.join(',')).join('\n');
    fs.writeFileSync('config/registry.csv', csvContent);
}

// Sort registry items: unclaimed items come first
function sortRegistry(items) {
    return items.sort((a, b) => {
        if (a.claimed === 'true' && b.claimed === 'false') {
            return 1; // Move claimed items to the end
        } else if (a.claimed === 'false' && b.claimed === 'true') {
            return -1; // Keep unclaimed items at the front
        }
        return 0; // Leave the order unchanged if both items are claimed or unclaimed
    });
}

// Function to send a confirmation email
function sendRegistryConfirmation(name, email, item) {
    const mailOptions = {
        from: process.env.EMAIL_FROM || 'wedding@example.com',
        to: email,
        bcc: process.env.NOTIFICATION_EMAIL || 'your-email@gmail.com',
        subject: 'Wedding Registry Confirmation',
        text: `Hi ${name},\n\nYou have successfully claimed the item "${item.item_name}" from the wedding registry. Thank you for your generous gift!\n\nItem details:\nName: ${item.item_name}\nPrice: $${item.price}\nStore: ${item.store}\nLink: ${item.link}\n\nSince we'll be flying back home we'd prefer if you could ship it to our home address at:\n\n120 Conch Street\nBikini Bottom, Pacific Ocean\n\nBest regards,\nAlice &\nBob`,
        html: `<p>Hi ${name},<br><br>You have successfully claimed the item "${item.item_name}" from the wedding registry. Thank you for your generous gift!<br><br>Item details:<br><ul><li>Name: ${item.item_name}</li><li>Price: $${item.price}</li><li>Store: ${item.store}</li><li>Link: ${item.link}</li></ul><br>Since we'll be flying back home we'd prefer if you could ship it to our home address at:<br><br>120 Conch Street<br>Bikini Bottom, Pacific Ocean<br><br>Best regards,<br>Alice &<br>Bob</p>`
    };

    transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
            console.log(error);
        } else {
            console.log('Email sent: ' + info.response);
        }
    });
}



// RSVP page
// Handle form submissions
app.post('/submit', (req, res) => {
    const { email, attending, qty, message, regret_name } = req.body;
    const timestamp = new Date().toISOString();
    const isAttending = attending === 'yes';

    // Get the primary name - either the first guest or the regret name
    let primaryName = 'Guest';
    let guestDetails = [];
    let guestsText = '';
    let guestsHtml = '';

    // If attending, process guest details
    if (isAttending) {
        // Extract guest information
        for (let i = 1; i <= parseInt(qty); i++) {
            const guestName = req.body[`guest${i}_name`];
            const guestFood = req.body[`guest${i}_food`];
            let guestDietary = '';
            if(`guest${i}_dietary` in req.body) {
                guestDietary = req.body[`guest${i}_dietary`];
            }

            guestDetails.push({ name: guestName, food: guestFood, dietary: guestDietary });
        }

        // Get the primary guest's name (first guest)
        primaryName = guestDetails.length > 0 ? guestDetails[0].name : 'Guest';

        // Format guest info for text output
        guestsText = guestDetails.map((guest, index) =>
            `Guest ${index + 1}: ${guest.name} - ${guest.food} ${guest.dietary}`
        ).join('\n');

        // Format guest info for HTML output
        guestsHtml = guestDetails.map((guest, index) =>
            `<p><strong>Guest ${index + 1}:</strong></p><ul><li>Name: ${guest.name}</li><li>Food Choice: ${guest.food}</li><li>Dietary Restrictions: ${guest.dietary || 'None'}</li></ul>`
        ).join('');
    } else {
        // Not attending - use the regret name
        primaryName = regret_name || 'Guest';
    }

    // Format the RSVP data for saving to file
    const attendanceStatus = isAttending ? `Attending: Yes\nNumber of Guests: ${qty}` : 'Attending: No';
    const logMessage = `Timestamp: ${timestamp}\nEmail: ${email}\n${attendanceStatus}\n\n${isAttending ? `Guest Details:\n${guestsText}\n\n` : `Guest: ${primaryName}\n\n`}Additional Notes: ${message || 'None'}\n${'='.repeat(50)}\n\n`;
    
    // Function to sanitize string for CSV
    const sanitizeForCSV = (str) => {
        if (str === null || str === undefined) return '';
        // Replace newlines, quotes, and commas
        return String(str)
            .replace(/\r?\n|\r/g, ' ')  // Replace newlines with spaces
            .replace(/"/g, '""');       // Escape quotes by doubling them
    };

    // Prepare CSV data - one row per guest for attending, one row for non-attending
    const csvFile = 'config/submissions.csv';
    const csvExists = fs.existsSync(csvFile);
    let csvError = false;

    // Write CSV header if file doesn't exist
    if (!csvExists) {
        try {
            fs.writeFileSync(csvFile, 'timestamp,email,attending,name,meal,dietary restrictions\n');
        } catch (csvHeaderErr) {
            console.error('Error creating CSV file:', csvHeaderErr);
            csvError = true;
        }
    }

    // Write to CSV file
    if (!csvError) {
        if (isAttending) {
            // Write each attending guest to CSV file
            guestDetails.forEach(guest => {
                try {
                    const csvLine = [
                        sanitizeForCSV(timestamp),
                        sanitizeForCSV(email),
                        sanitizeForCSV('yes'),
                        sanitizeForCSV(guest.name),
                        sanitizeForCSV(guest.food),
                        sanitizeForCSV(guest.dietary)
                    ].map(field => `"${field}"`).join(',') + '\n';

                    fs.appendFileSync(csvFile, csvLine);
                } catch (csvAppendErr) {
                    console.error('Error writing to CSV file:', csvAppendErr);
                    csvError = true;
                }
            });
        } else {
            // Write a single line for non-attending person
            try {
                const csvLine = [
                    sanitizeForCSV(timestamp),
                    sanitizeForCSV(email),
                    sanitizeForCSV('no'),
                    sanitizeForCSV(regret_name),
                    sanitizeForCSV('N/A'),
                    sanitizeForCSV('N/A')
                ].map(field => `"${field}"`).join(',') + '\n';

                fs.appendFileSync(csvFile, csvLine);
            } catch (csvAppendErr) {
                console.error('Error writing to CSV file:', csvAppendErr);
                csvError = true;
            }
        }
    }

    // Save the form data to text file
    fs.appendFile('config/submissions.txt', logMessage, (err) => {
        if (err) {
            console.error('Error saving to text file:', err);
            if (csvError) {
                res.status(500).send('Error saving form data');
                return;
            }
        }
        
        if (csvError) {
            console.warn('CSV data could not be saved completely, but text data was saved');
        }
        
        // Send confirmation email to the guest
        const confirmationMailOptions = {
            from: process.env.EMAIL_FROM || 'wedding@example.com',
            to: email,
            bcc: process.env.NOTIFICATION_EMAIL || 'your-email@gmail.com', // BCC us on the confirmation
            subject: 'Alice & Bob Wedding RSVP Confirmation',
            text: isAttending ?
                `Dear ${primaryName},

Thank you for your RSVP! We're so excited that you'll be joining us.

Here's a summary of the information you provided:

Number of Guests: ${qty}

Guest Details:
${guestsText}

Additional Notes: ${message || 'None'}

If you need to make any changes to your RSVP, please contact us directly by replying to this email.

All details about the wedding logistics will be available at https://wedding.website

We look forward to celebrating with you!

Best,
Alice &
Bob` :
                `Dear ${primaryName},

Thank you for your RSVP. We're sorry you won't be able to join us, but we appreciate you letting us know.

Additional Notes: ${message || 'None'}

If your plans change and you're able to attend after all, please contact us directly by replying to this email.

Best wishes,
Alice &
Bob`,
            html: isAttending ?
                `<p>Dear ${primaryName},</p>

<p>Thank you for your RSVP! We're so excited that you'll be joining us.</p>

<p>Here's a summary of the information you provided:</p>

<p><strong>Number of Guests:</strong> ${qty}</p>

<h3>Guest Details:</h3>
${guestsHtml}

<p><strong>Additional Notes:</strong> ${message || 'None'}</p>

<p>If you need to make any changes to your RSVP, please contact us directly by replying to this email.</p>

<p>All details about the wedding logistics will be available at <a href="https://wedding.website">wedding.website</a></p>

<p>We look forward to celebrating with you!</p>

<p>Best,<br>
Alice &<br>
Bob</p>` :
                `<p>Dear ${primaryName},</p>

<p>Thank you for your RSVP. We're sorry you won't be able to join us, but we appreciate you letting us know.</p>

<p><strong>Additional Notes:</strong> ${message || 'None'}</p>

<p>If your plans change and you're able to attend after all, please contact us directly by replying to this email.</p>

<p>Best wishes,<br>
Alice &<br>
Bob</p>`
        };

         transporter.sendMail(confirmationMailOptions, (confirmEmailErr, confirmInfo) => {
             if (confirmEmailErr) {
                 console.error('Error sending confirmation email:', confirmEmailErr);
             }
             // Redirect regardless of email success
             res.redirect('/success');
         });
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

