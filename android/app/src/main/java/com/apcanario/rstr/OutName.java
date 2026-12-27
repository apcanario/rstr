package com.apcanario.rstr;

/** The name of a file that the page gives. It becomes a file in the folder of the app, so no path may be in it. No Android here: tested without a device. */
final class OutName {

    static final int MOST = 120;

    private OutName() {}

    /** The name without a path and without what a phone or a computer refuses in a name, or null when nothing is left. */
    static String clean(String raw) {
        if (raw == null) return null;
        String s = raw.replaceAll("[\\p{Cntrl}/\\\\:*?\"<>|]", "_").trim();
        while (s.startsWith(".")) s = s.substring(1).trim();
        if (s.isEmpty()) return null;
        if (s.length() <= MOST) return s;
        int dot = s.lastIndexOf('.');
        String end = dot > 0 && s.length() - dot <= 10 ? s.substring(dot) : "";
        return s.substring(0, MOST - end.length()) + end;
    }
}
