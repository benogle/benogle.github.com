// Posts keep Jekyll's `permalink: date` URLs: /2009/04/20/jquery-pong.html
export default {
  permalink: (data) => {
    const d = data.page.date;
    const pad = (n) => String(n).padStart(2, "0");
    return `/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${data.page.fileSlug}.html`;
  },
};
