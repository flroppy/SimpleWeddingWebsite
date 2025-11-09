/* Add captions to figures in markdown per https://www.alpower.com/tutorials/adding-figures-with-captions-to-images-in-markdown-with-eleventy/
Note: will NOT work if there is not a newline prior to the image */
let markdownIt = require("markdown-it");
let options = {
    // whatever options you have set for the library here
    html:true,
};
let mdfigcaption = require('markdown-it-image-figures');
let figoptions = {
    figcaption: true
};
const mdLib = markdownIt(options).use(mdfigcaption, figoptions);

module.exports = function(eleventyConfig) {
    eleventyConfig.addPassthroughCopy("public");
    eleventyConfig.addPassthroughCopy({
        "public/favicon.ico": "favicon.ico"
    });
    eleventyConfig.addPassthroughCopy({
        "public/favicon.png": "favicon.png"
    });

    eleventyConfig.setLibrary("md", mdLib);

    return {
        dir: {
            input: "src",
            includes: "_includes",
            output: "_site",
        },
    };
};

