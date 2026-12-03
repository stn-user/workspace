package fr.familiia.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class ModelDownloaderTest {
    private static final String SOURCE_URL = "https://fixture.invalid/model.gguf";

    @Rule
    public final TemporaryFolder temporaryFolder = new TemporaryFolder();

    @Test
    public void resumesFromTheExistingPartialFile() throws Exception {
        byte[] fixture = "synthetic-model-fixture".getBytes(StandardCharsets.UTF_8);
        int offset = 8;
        File directory = temporaryFolder.newFolder();
        File partFile = partialFile(directory);
        Files.write(partFile.toPath(), slice(fixture, 0, offset));
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_PARTIAL,
            "bytes " + offset + "-" + (fixture.length - 1) + "/" + fixture.length,
            slice(fixture, offset, fixture.length)
        ));

        ModelDownloader downloader = download(directory, fixture, sha256(fixture), environment);

        assertEquals(ModelDownloader.State.READY, downloader.state());
        assertArrayEquals(fixture, Files.readAllBytes(downloader.modelFile().toPath()));
        assertEquals("bytes=" + offset + "-", environment.connection.getRequestProperty("Range"));
        assertFalse(partFile.exists());
    }

    @Test
    public void discardsPartialFileWhenTheContentHashIsWrong() throws Exception {
        byte[] expected = "synthetic-model-fixture".getBytes(StandardCharsets.UTF_8);
        byte[] received = expected.clone();
        received[0] ^= 1;
        File directory = temporaryFolder.newFolder();
        File partFile = partialFile(directory);
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_OK,
            null,
            received
        ));

        ModelDownloader downloader = download(directory, expected, sha256(expected), environment);

        assertEquals(ModelDownloader.State.ERROR, downloader.state());
        assertTrue(downloader.message().contains("empreinte"));
        assertFalse(downloader.modelFile().exists());
        assertFalse(partFile.exists());
    }

    @Test
    public void rejectsAnAnnouncedContentLengthThatDoesNotMatchTheExpectedSize() throws Exception {
        byte[] fixture = "synthetic-model-fixture".getBytes(StandardCharsets.UTF_8);
        File directory = temporaryFolder.newFolder();
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_OK,
            null,
            fixture,
            fixture.length - 1
        ));

        ModelDownloader downloader = download(directory, fixture, sha256(fixture), environment);

        assertEquals(ModelDownloader.State.ERROR, downloader.state());
        assertTrue(downloader.message().contains("taille annoncée"));
        assertFalse(downloader.modelFile().exists());
        assertFalse(partialFile(directory).exists());
    }

    @Test
    public void restartsFromZeroWhenTheServerIgnoresTheRangeRequest() throws Exception {
        byte[] fixture = "synthetic-model-fixture".getBytes(StandardCharsets.UTF_8);
        File directory = temporaryFolder.newFolder();
        Files.write(partialFile(directory).toPath(), slice(fixture, 0, 5));
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_OK,
            null,
            fixture
        ));

        ModelDownloader downloader = download(directory, fixture, sha256(fixture), environment);

        assertEquals(ModelDownloader.State.READY, downloader.state());
        assertArrayEquals(fixture, Files.readAllBytes(downloader.modelFile().toPath()));
        assertEquals("bytes=5-", environment.connection.getRequestProperty("Range"));
    }

    @Test
    public void preservesLegacyQ4CacheWhenDownloadingQ8Model() throws Exception {
        byte[] fixture = "synthetic-q8-model".getBytes(StandardCharsets.UTF_8);
        byte[] legacyCache = "synthetic-q4-cache".getBytes(StandardCharsets.UTF_8);
        File directory = temporaryFolder.newFolder();
        File legacyModelFile = new File(directory, "Qwen3-1.7B-Q4_K_M.gguf");
        Files.write(legacyModelFile.toPath(), legacyCache);
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_OK,
            null,
            fixture
        ));

        ModelDownloader downloader = download(directory, fixture, sha256(fixture), environment);

        assertEquals(ModelDownloader.State.READY, downloader.state());
        assertArrayEquals(fixture, Files.readAllBytes(downloader.modelFile().toPath()));
        assertArrayEquals(legacyCache, Files.readAllBytes(legacyModelFile.toPath()));
    }

    @Test
    public void rejectsAResumeResponseForTheWrongOffset() throws Exception {
        byte[] fixture = "synthetic-model-fixture".getBytes(StandardCharsets.UTF_8);
        int offset = 6;
        File directory = temporaryFolder.newFolder();
        File partFile = partialFile(directory);
        byte[] prefix = slice(fixture, 0, offset);
        Files.write(partFile.toPath(), prefix);
        TestEnvironment environment = new TestEnvironment(new Response(
            HttpURLConnection.HTTP_PARTIAL,
            "bytes 0-" + (fixture.length - offset - 1) + "/" + fixture.length,
            slice(fixture, offset, fixture.length)
        ));

        ModelDownloader downloader = download(directory, fixture, sha256(fixture), environment);

        assertEquals(ModelDownloader.State.ERROR, downloader.state());
        assertTrue(downloader.message().contains("reprise incohérente"));
        assertArrayEquals(prefix, Files.readAllBytes(partFile.toPath()));
        assertFalse(downloader.modelFile().exists());
    }

    private static ModelDownloader download(
        File directory,
        byte[] expected,
        String expectedSha256,
        TestEnvironment environment
    ) throws Exception {
        CountDownLatch terminalState = new CountDownLatch(1);
        AtomicReference<ModelDownloader> reference = new AtomicReference<>();
        ModelDownloader downloader = new ModelDownloader(
            directory,
            () -> {
                ModelDownloader current = reference.get();
                if (current != null && (current.state() == ModelDownloader.State.READY
                    || current.state() == ModelDownloader.State.ERROR)) {
                    terminalState.countDown();
                }
            },
            expected.length,
            expectedSha256,
            SOURCE_URL,
            0,
            environment
        );
        reference.set(downloader);
        downloader.start();
        assertTrue("download did not reach a terminal state", terminalState.await(5, TimeUnit.SECONDS));
        return downloader;
    }

    private static File partialFile(File directory) {
        return new File(directory, "Qwen3-1.7B-Q8_0.gguf.part");
    }

    private static byte[] slice(byte[] bytes, int start, int end) {
        return java.util.Arrays.copyOfRange(bytes, start, end);
    }

    private static String sha256(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder hex = new StringBuilder();
        for (byte value : digest) hex.append(String.format(Locale.ROOT, "%02x", value));
        return hex.toString();
    }

    private static final class TestEnvironment implements ModelDownloader.DownloadEnvironment {
        private final Response response;
        private FakeHttpURLConnection connection;

        TestEnvironment(Response response) {
            this.response = response;
        }

        @Override
        public boolean isUnmeteredWifi() {
            return true;
        }

        @Override
        public long availableBytes(File directory) {
            return Long.MAX_VALUE;
        }

        @Override
        public HttpURLConnection openConnection(URL url) {
            connection = new FakeHttpURLConnection(url, response);
            return connection;
        }
    }

    private static final class Response {
        private final int code;
        private final String contentRange;
        private final byte[] body;
        private final long contentLength;

        Response(int code, String contentRange, byte[] body) {
            this(code, contentRange, body, body.length);
        }

        Response(int code, String contentRange, byte[] body, long contentLength) {
            this.code = code;
            this.contentRange = contentRange;
            this.body = body;
            this.contentLength = contentLength;
        }
    }

    private static final class FakeHttpURLConnection extends HttpURLConnection {
        private final Response response;

        FakeHttpURLConnection(URL url, Response response) {
            super(url);
            this.response = response;
        }

        @Override
        public int getResponseCode() {
            return response.code;
        }

        @Override
        public String getHeaderField(String name) {
            if ("Content-Range".equalsIgnoreCase(name)) return response.contentRange;
            return null;
        }

        @Override
        public long getContentLengthLong() {
            return response.contentLength;
        }

        @Override
        public InputStream getInputStream() {
            return new ByteArrayInputStream(response.body);
        }

        @Override
        public void disconnect() {}

        @Override
        public boolean usingProxy() {
            return false;
        }

        @Override
        public void connect() {}
    }
}
