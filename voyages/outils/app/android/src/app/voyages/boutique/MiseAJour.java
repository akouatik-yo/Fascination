package app.voyages.boutique;

import java.io.*;
import java.security.*;
import java.util.*;
import java.util.zip.*;

/* Voyages : les mises à jour légères. Un fichier « Voyages-maj-N.zip » ne contient que ce qui a changé depuis la version N-1 :
     maj.txt  (la liste signée de TOUS les fichiers de la nouvelle version : empreinte, taille, chemin) ;
     maj.sig  (signature de maj.txt par la clé de l'application : sans elle, rien n'est lu) ;
     www/…    (les fichiers nouveaux ou changés).
   La première mise à jour recopie le contenu de l'APK dans le dossier privé ; les suivantes n'y posent que les fichiers changés.
   Une coupure à n'importe quel moment se reprend ou s'annule au lancement. Aucune classe d'Android ici : essayé sans tablette
   par outils/app/essais-maj.mjs. */
class MiseAJour {
    interface Source { InputStream ouvrir(String chemin) throws IOException; }
    interface Suivi { void avance(long fait, long total); }
    static class Refus extends Exception { Refus(String m) { super(m); } }
    static class Fiche { String empreinte; long taille; }

    private final File base, www, neuf, etat, attente;
    private final Source apk;
    private final int versionApk;

    MiseAJour(File dossier, Source apk, int versionApk) {
        base = dossier; www = new File(base, "www"); neuf = new File(base, "www-neuf"); etat = new File(base, "etat.txt"); attente = new File(base, "attente.txt");
        this.apk = apk; this.versionApk = versionApk;
    }

    /* au lancement : finit une pose commencée, oublie une copie plus vieille que l'APK. Rend le dossier à ouvrir, ou null (l'APK) */
    File preparer() {
        try {
            if (attente.exists()) poser();
            int v = versionPosee();
            if (v > versionApk && new File(www, "index.html").isFile()) { if (neuf.exists()) effacer(neuf); return www; }
        } catch (Exception e) { /* copie illisible : l'APK, toujours entier, prend le relais */ }
        effacer(etat); effacer(attente); effacer(neuf); effacer(www);
        return null;
    }

    int version() { int v = versionPosee(); return v > versionApk ? v : versionApk; }

    /* la version posée n'arrive pas à s'ouvrir : on revient à l'APK */
    void renoncer() { effacer(etat); effacer(attente); effacer(neuf); effacer(www); }

    int installer(File zip, PublicKey cle, long place, Suivi suivi) throws Exception {
        ZipFile z;
        try { z = new ZipFile(zip); } catch (IOException e) { throw new Refus("Ce fichier n’est pas une mise à jour de Voyages, ou il est incomplet."); }
        try {
            ZipEntry el = z.getEntry("maj.txt"), es = z.getEntry("maj.sig");
            if (el == null || es == null || el.getSize() > (8 << 20) || es.getSize() > 8192) throw new Refus("Ce fichier n’est pas une mise à jour de Voyages.");
            byte[] liste = tout(z.getInputStream(el), 8 << 20), sceau = tout(z.getInputStream(es), 8192);
            Signature s = Signature.getInstance("EC".equals(cle.getAlgorithm()) ? "SHA256withECDSA" : "SHA256withRSA");
            s.initVerify(cle); s.update(liste);
            boolean bon; try { bon = s.verify(sceau); } catch (SignatureException e) { bon = false; }
            if (!bon) throw new Refus("Cette mise à jour n’est pas signée par l’atelier : elle n’est pas installée.");

            int de = 0, vers = 0; Map<String, Fiche> fiches = new LinkedHashMap<String, Fiche>();
            for (String l : new String(liste, "UTF-8").split("\n")) {
                String[] m = l.split(" ", 4);
                if (m[0].equals("de")) de = Integer.parseInt(m[1]);
                else if (m[0].equals("vers")) vers = Integer.parseInt(m[1]);
                else if (m[0].equals("f") && m.length == 4) {
                    if (!sain(m[3])) throw new Refus("Cette mise à jour contient une adresse interdite.");
                    Fiche f = new Fiche(); f.empreinte = m[1]; f.taille = Long.parseLong(m[2]); fiches.put(m[3], f);
                }
            }
            int ici = version();
            if (vers == ici) throw new Refus("La version " + vers + " est déjà installée.");
            if (vers < ici) throw new Refus("Cette mise à jour (" + vers + ") est plus ancienne que ta version (" + ici + ").");
            if (de != ici) throw new Refus("Cette mise à jour part de la version " + de + ", et tu as la " + ici + ". Installe d’abord la mise à jour " + (ici + 1) + ".");
            if (!fiches.containsKey("index.html")) throw new Refus("Cette mise à jour est incomplète.");

            boolean deApk = versionPosee() <= versionApk;      // première fois : tout l'APK est recopié
            long total = 0;
            for (Map.Entry<String, Fiche> e : fiches.entrySet()) if (deApk || z.getEntry("www/" + e.getKey()) != null) total += e.getValue().taille;
            if (place >= 0 && place < total + (30L << 20)) throw new Refus("Il manque de la place : il faut environ " + ((total >> 20) + 30) + " Mo libres.");

            effacer(attente); effacer(neuf); if (deApk) { effacer(etat); effacer(www); }
            if (!neuf.mkdirs()) throw new IOException("dossier");
            long fait = 0;
            for (Map.Entry<String, Fiche> e : fiches.entrySet()) {
                String c = e.getKey(); Fiche f = e.getValue(); ZipEntry ez = z.getEntry("www/" + c);
                if (ez == null && !deApk) { if (new File(www, c).length() != f.taille) throw new Refus("Un fichier de la version " + ici + " manque : il faut réinstaller l’application complète."); continue; }
                InputStream in; try { in = ez != null ? z.getInputStream(ez) : apk.ouvrir(c); } catch (IOException x) { throw new Refus("Cette mise à jour ne correspond pas à ta version (" + c + ")."); }
                if (!copier(in, new File(neuf, c), f)) throw new Refus("La mise à jour est abîmée (" + c + "). Télécharge-la de nouveau.");
                fait += f.taille; if (suivi != null) suivi.avance(fait, total);
            }
            /* tout est vérifié : à partir d'ici, une coupure se termine au prochain lancement */
            File t = new File(base, "attente.tmp"); ecrire(t, ("vers " + vers + "\n" + new String(liste, "UTF-8")).getBytes("UTF-8"));
            if (!t.renameTo(attente)) throw new IOException("attente");
            poser();
            return vers;
        } catch (Exception e) { if (!attente.exists()) effacer(neuf); throw e; }
        finally { z.close(); }
    }

    private void poser() throws IOException {
        InputStream in = new FileInputStream(attente); String[] l = new String(tout(in, 16 << 20), "UTF-8").split("\n");
        int vers = Integer.parseInt(l[0].split(" ")[1]); Set<String> garder = new HashSet<String>();
        for (String x : l) if (x.startsWith("f ")) garder.add(x.split(" ", 4)[3]);
        deplacer(neuf, www);
        elaguer(www, "", garder);
        for (String c : garder) if (!new File(www, c).isFile()) throw new IOException("manque " + c);
        File t = new File(base, "etat.tmp"); ecrire(t, ("version " + vers + "\n").getBytes("UTF-8"));
        if (!t.renameTo(etat)) throw new IOException("état");
        effacer(attente); effacer(neuf);
    }

    private int versionPosee() {
        try { String[] m = new String(tout(new FileInputStream(etat), 200), "UTF-8").trim().split(" "); return Integer.parseInt(m[1]); } catch (Exception e) { return 0; }
    }

    static boolean sain(String c) {
        if (c.length() == 0 || c.length() > 240 || c.startsWith("/") || c.indexOf('\\') >= 0 || c.indexOf(':') >= 0) return false;
        for (String p : c.split("/", -1)) if (p.length() == 0 || p.equals(".") || p.equals("..")) return false;
        for (int i = 0; i < c.length(); i++) if (c.charAt(i) < 32) return false;
        return true;
    }

    private static boolean copier(InputStream in, File vers, Fiche f) throws Exception {
        File d = vers.getParentFile(); if (!d.isDirectory() && !d.mkdirs() && !d.isDirectory()) throw new IOException("dossier");
        MessageDigest h = MessageDigest.getInstance("SHA-256"); long n = 0; byte[] b = new byte[65536]; int k;
        FileOutputStream o = new FileOutputStream(vers);
        try { while ((k = in.read(b)) > 0) { n += k; if (n > f.taille) return false; h.update(b, 0, k); o.write(b, 0, k); } o.getFD().sync(); } finally { o.close(); in.close(); }
        StringBuilder s = new StringBuilder(); for (byte x : h.digest()) s.append(String.format("%02x", x & 255));
        return n == f.taille && s.toString().equals(f.empreinte);
    }

    private static void deplacer(File de, File vers) throws IOException {
        File[] l = de.listFiles(); if (l == null) return;
        if (!vers.isDirectory() && !vers.mkdirs()) throw new IOException("dossier");
        for (File f : l) {
            File v = new File(vers, f.getName());
            if (f.isDirectory()) { if (v.isFile()) v.delete(); deplacer(f, v); }
            else { if (v.isDirectory()) effacer(v); if (!f.renameTo(v)) { v.delete(); if (!f.renameTo(v)) throw new IOException("pose"); } }
        }
    }

    private static void elaguer(File d, String prefixe, Set<String> garder) {
        File[] l = d.listFiles(); if (l == null) return;
        for (File f : l) { String c = prefixe + f.getName(); if (f.isDirectory()) { elaguer(f, c + "/", garder); String[] r = f.list(); if (r != null && r.length == 0) f.delete(); } else if (!garder.contains(c)) f.delete(); }
    }

    static void effacer(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) effacer(x); f.delete(); }

    private static void ecrire(File f, byte[] b) throws IOException { FileOutputStream o = new FileOutputStream(f); try { o.write(b); o.getFD().sync(); } finally { o.close(); } }

    static byte[] tout(InputStream in, int max) throws IOException {
        try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int k; while ((k = in.read(b)) > 0) { o.write(b, 0, k); if (o.size() > max) throw new IOException("trop grand"); } return o.toByteArray(); } finally { in.close(); }
    }
}
