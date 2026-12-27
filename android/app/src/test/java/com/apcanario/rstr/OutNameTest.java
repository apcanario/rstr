package com.apcanario.rstr;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class OutNameTest {

    @Test
    public void aGoodNameStays() {
        assertEquals("rstr-k3x9-3x4-1080.jpg", OutName.clean("rstr-k3x9-3x4-1080.jpg"));
        assertEquals("câmara.jpg", OutName.clean("câmara.jpg"));
    }

    @Test
    public void noPathComesThrough() {
        assertEquals("_.._x.jpg", OutName.clean("../../x.jpg"));
        assertEquals("_data_x.jpg", OutName.clean("/data/x.jpg"));
        assertEquals("a_b.jpg", OutName.clean("a\\b.jpg"));
    }

    @Test
    public void nothingIsNoName() {
        assertNull(OutName.clean(null));
        assertNull(OutName.clean("  "));
        assertNull(OutName.clean(".."));
    }

    @Test
    public void aLongNameKeepsItsEnd() {
        String s = OutName.clean("x".repeat(300) + ".jpg");
        assertEquals(OutName.MOST, s.length());
        assertEquals(".jpg", s.substring(OutName.MOST - 4));
    }
}
