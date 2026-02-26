const mega = require("megajs");

let email = 'email likho'; // mega email
let pw = 'password likho idr'; // mega password

const upload = (fileStream, fileName) => {
  return new Promise((resolve, reject) => {
    try {
      const storage = new mega.Storage({
        email: email,
        password: pw,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/42.0.2311.135 Safari/537.36 Edge/12.246"
      }, () => {
        const uploadOptions = {
          name: fileName,
          allowUploadBuffering: true
        };
        
        fileStream.pipe(storage.upload(uploadOptions));
        
        storage.on("add", file => {
          file.link((err, link) => {
            if (err) {
              throw err;
            }
            storage.close();
            resolve(link);
          });
        });
      });
    } catch (error) {
      reject(error);
    }
  });
};

module.exports = {
  upload: upload
};