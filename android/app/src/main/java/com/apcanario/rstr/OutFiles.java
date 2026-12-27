package com.apcanario.rstr;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * The files of one export on their way out of the app. Each export has a folder of its own: a mail that is not sent yet may still read a
 * poster of the one before. A piece that is not the next one and a file that is not whole are refused. No Android here: tested without a device.
 */
final class OutFiles {

    static final long DAY = 24 * 60 * 60 * 1000L;
    /** The folder with all exports; res/xml/file_paths.xml names it. */
    private final File all;
    private File folder;

    OutFiles(File all) {
        this.all = all;
    }

    private static void empty(File d) {
        File[] files = d.listFiles();
        if (files != null) for (File f : files) f.delete();
        d.delete();
    }

    /** A new folder, and those that are older than a day go. */
    void begin(long now) throws IOException {
        folder = null;
        File[] old = all.listFiles();
        if (old != null) for (File d : old) if (now - d.lastModified() >= DAY) empty(d);
        File made = new File(all, String.valueOf(now));
        while (made.exists()) made = new File(all, String.valueOf(++now));
        if (!made.mkdirs()) throw new IOException("no folder");
        folder = made;
    }

    /** One piece more of a file. */
    void write(String raw, long offset, byte[] piece) throws IOException {
        File f = at(raw);
        if (f.length() != offset) throw new IOException("this is not the next piece of " + f.getName());
        try (OutputStream out = new FileOutputStream(f, true)) {
            out.write(piece);
        }
    }

    /** The file, when each byte of it is there. */
    File whole(String raw, long bytes) throws IOException {
        File f = at(raw);
        if (!f.isFile() || f.length() != bytes) throw new IOException(f.getName() + " is not whole");
        return f;
    }

    private File at(String raw) throws IOException {
        if (folder == null) throw new IOException("no export has begun");
        String name = OutName.clean(raw);
        if (name == null) throw new IOException("a file has no name");
        return new File(folder, name);
    }

    /** Nobody needs the files of this export here: they are in Downloads, or they are not whole. */
    void drop() {
        if (folder != null) empty(folder);
        folder = null;
    }
}
