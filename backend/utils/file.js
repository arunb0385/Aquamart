//Saves base64 images. The type is detected from the file content, not from its name.
const { path, fs, crypto } = require("@npm");
const { env }              = require("@config/global");

const uploadDir = path.join(__dirname, "..", "uploads", "product");

const detectType = (buffer) => {
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "png";
    }
    if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
        return "jpg";
    }
    if ((buffer.toString("latin1", 0, 4) === "RIFF") && (buffer.toString("latin1", 8, 12) === "WEBP")) {
        return "webp";
    }
    return null;
};

exports.saveImage = async(base64) => {
    const buffer = Buffer.from(base64.replace(/^data:[^,]*,/, ""), "base64");
    const type   = detectType(buffer);
    if (!type) {
        return { sts: false, code: 400, msg: "Please check the highlighted fields", rslt: [], error: { file: "Upload a PNG, JPG or WebP image" } };
    }
    if (buffer.length > (env.maxFileSize * 1024 * 1024)) {
        return { sts: false, code: 413, msg: "Please check the highlighted fields", rslt: [], error: { file: `Image must be smaller than ${env.maxFileSize} MB` } };
    }
    await fs.promises.mkdir(uploadDir, { recursive: true });
    const fileName = `${crypto.randomUUID()}.${type}`;
    await fs.promises.writeFile(path.join(uploadDir, fileName), buffer);
    return { sts: true, msg: "Image saved", rslt: { image: `/uploads/product/${fileName}` }, error: [] };
};
