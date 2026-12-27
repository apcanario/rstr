package com.apcanario.rstr;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class OutFilesTest {

    @Rule
    public TemporaryFolder temp = new TemporaryFolder();

    private File all;
    private OutFiles out;

    @Before
    public void make() {
        all = new File(temp.getRoot(), "out");
        out = new OutFiles(all);
    }

    private static byte[] bytes(int n, int from) {
        byte[] b = new byte[n];
        for (int i = 0; i < n; i++) b[i] = (byte) (from + i * 7);
        return b;
    }

    @Test
    public void severalFilesArriveWholeInPieces() throws IOException {
        out.begin(1000);
        out.write("a.jpg", 0, bytes(6, 0));
        out.write("a.jpg", 6, bytes(6, 42));
        out.write("b.png", 0, bytes(5, 9));
        assertArrayEquals(bytes(12, 0), Files.readAllBytes(out.whole("a.jpg", 12).toPath()));
        assertArrayEquals(bytes(5, 9), Files.readAllBytes(out.whole("b.png", 5).toPath()));
    }

    @Test
    public void aFileThatIsNotWholeIsRefused() throws IOException {
        out.begin(1000);
        out.write("a.jpg", 0, bytes(6, 0));
        assertThrows(IOException.class, () -> out.whole("a.jpg", 12));
        assertThrows(IOException.class, () -> out.whole("a.jpg", 5));
        assertThrows(IOException.class, () -> out.whole("never.jpg", 0));
    }

    @Test
    public void aPieceThatIsNotTheNextOneIsRefused() throws IOException {
        out.begin(1000);
        out.write("a.jpg", 0, bytes(6, 0));
        assertThrows(IOException.class, () -> out.write("a.jpg", 0, bytes(6, 0)));
        assertThrows(IOException.class, () -> out.write("a.jpg", 12, bytes(6, 0)));
        assertThrows(IOException.class, () -> out.write("b.jpg", 6, bytes(6, 0)));
        assertEquals(6, out.whole("a.jpg", 6).length());
    }

    @Test
    public void nothingIsWrittenBeforeAnExportOrOutsideItsFolder() throws IOException {
        assertThrows(IOException.class, () -> out.write("a.jpg", 0, bytes(6, 0)));
        assertThrows(IOException.class, () -> out.whole("a.jpg", 6));
        out.begin(1000);
        assertThrows(IOException.class, () -> out.write("..", 0, bytes(6, 0)));
        out.write("../../a.jpg", 0, bytes(6, 0));
        assertEquals(new File(all, "1000"), out.whole("../../a.jpg", 6).getParentFile());
    }

    @Test
    public void theExportBeforeStaysForADay() throws IOException {
        long now = System.currentTimeMillis();
        out.begin(now);
        out.write("a.jpg", 0, bytes(6, 0));
        File first = out.whole("a.jpg", 6);
        out.begin(now);
        assertThrows(IOException.class, () -> out.whole("a.jpg", 6));
        assertTrue("a mail may still read it", first.isFile());
        assertTrue(first.getParentFile().setLastModified(now - OutFiles.DAY));
        out.begin(now + 5); // another name: a folder that is gone gives its name back
        assertFalse(first.exists());
        assertFalse(first.getParentFile().exists());
    }

    @Test
    public void whatIsDroppedIsGone() throws IOException {
        out.begin(1000);
        out.write("a.jpg", 0, bytes(6, 0));
        File f = out.whole("a.jpg", 6);
        out.drop();
        assertFalse(f.getParentFile().exists());
        assertThrows(IOException.class, () -> out.whole("a.jpg", 6));
    }
}
