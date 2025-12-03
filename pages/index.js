import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export default function App() {
  const [step, setStep] = useState("username");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [userInfo, setUserInfo] = useState({ username: "", loginTime: new Date() });
  const [isInitialized, setIsInitialized] = useState(false);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [description, setDescription] = useState("");

  const saveSessionToSupabase = async (user) => {
    try {
      await supabase.from("sessions").insert([
        {
          username: user.username,
          login_time: new Date().toISOString(),
          device_info: navigator.userAgent,
          ip_address: "auto",
        },
      ]);
    } catch (err) {
      console.error("Saqlashda xato:", err);
    }
  };

  useEffect(() => {
    const savedSession = localStorage.getItem("mochi_session");
    if (savedSession) {
      const session = JSON.parse(savedSession);
      setUserInfo(session);
      setLoggedIn(true);
    }
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (loggedIn) {
      fetchFiles();
    }
  }, [loggedIn]);

  const fetchFiles = async () => {
    try {
      const { data, error: fetchError } = await supabase.storage
        .from("uploads")
        .list(`${userInfo.username}/`);

      if (fetchError) {
        console.error("Fayllarni olib kelishda xato:", fetchError);
        return;
      }

      // Har bir fayl uchun metadata olish
      const filesWithMetadata = await Promise.all(
        (data || []).map(async (file) => {
          const { data: metadata } = await supabase.storage
            .from("uploads")
            .getPublicUrl(`${userInfo.username}/${file.name}`);

          return {
            name: file.name,
            url: metadata.publicUrl,
            created: file.created_at,
          };
        })
      );

      setFiles(filesWithMetadata);
    } catch (err) {
      console.error("Fayllarni olib kelishda xato:", err);
    }
  };

  const handleFileUpload = async (e) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      for (let file of selectedFiles) {
        // Fayl hajmi tekshir
        if (file.size > MAX_FILE_SIZE) {
          setError(
            `${file.name} 50MB dan katta. Fayl: ${(file.size / 1024 / 1024).toFixed(2)}MB`
          );
          continue;
        }

        // Fayl nomi tayyorla
        const timestamp = Date.now();
        const fileName = `${timestamp}_${file.name}`;
        const filePath = `${userInfo.username}/${fileName}`;

        // Faylni yuklash
        const { error: uploadError } = await supabase.storage
          .from("uploads")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          setError(`${file.name} yuklashda xato: ${uploadError.message}`);
          continue;
        }

        // Tavsifni bazaga saqla
        if (description.trim()) {
          await supabase.from("file_descriptions").insert([
            {
              username: userInfo.username,
              file_name: fileName,
              description: description,
              file_type: file.type.startsWith("video") ? "video" : "image",
              created_at: new Date().toISOString(),
            },
          ]);
        }
      }

      setMessage("✓ Fayllar muvaffaqiyatli yuklandi!");
      setDescription("");
      e.target.value = "";
      await fetchFiles();
    } catch (err) {
      setError("Yuklashda xato: " + err.message);
    }

    setUploading(false);
  };

  const deleteFile = async (fileName) => {
    try {
      const filePath = `${userInfo.username}/${fileName}`;
      await supabase.storage.from("uploads").remove([filePath]);

      // Tavsifni o'chir
      await supabase
        .from("file_descriptions")
        .delete()
        .eq("file_name", fileName);

      setMessage("✓ Fayl o'chirildi!");
      await fetchFiles();
    } catch (err) {
      setError("O'chirishda xato: " + err.message);
    }
  };

  const sendUsername = async () => {
    if (!username.trim()) return setError("Username kiriting!");
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/sendCode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();

      if (!data.ok) {
        setError(data.error || "Xatolik yuz berdi");
        setLoading(false);
        return;
      }

      setMessage("✓ Kod Telegram'ga yuborildi");
      setStep("code");
    } catch (err) {
      setError("Server bilan bog'lanishda xatolik");
    }
    setLoading(false);
  };

  const verifyCode = async () => {
    if (code.length !== 6) return setError("Kod 6 xonali bo'lishi kerak!");
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/verifyCode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();

      if (!data.ok) {
        setError(data.error || "Kod noto'g'ri");
        setLoading(false);
        return;
      }

      const newSession = {
        username,
        loginTime: new Date().toISOString(),
      };

      localStorage.setItem("mochi_session", JSON.stringify(newSession));
      await saveSessionToSupabase({ username });

      setUserInfo(newSession);
      setMessage("✓ Muvaffaqiyatli kirish!");
      setTimeout(() => setLoggedIn(true), 600);
    } catch (err) {
      setError("Server bilan bog'lanishda xatolik");
    }
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem("mochi_session");
    setLoggedIn(false);
    setStep("username");
    setUsername("");
    setCode("");
    setError("");
    setMessage("");
    setUserInfo({ username: "", loginTime: "" });
    setFiles([]);
  };

  if (!isInitialized) {
    return <div style={{ minHeight: "100vh", background: "#0f0f0f" }}></div>;
  }

  // HOME PAGE - FILE UPLOAD
  if (loggedIn) {
    const loginDate = new Date(userInfo.loginTime);

    return (
      <div style={{ minHeight: "100vh", backgroundColor: "#0f0f0f", color: "#fff" }}>
        {/* Header */}
        <div
          style={{
            background: "linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%)",
            borderBottom: "1px solid #333",
            padding: "20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: "700" }}>
            🍵 Mochi Cloud
          </h1>
          <button
            onClick={logout}
            style={{
              padding: "10px 16px",
              backgroundColor: "#222",
              border: "1px solid #333",
              borderRadius: "8px",
              color: "#fff",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "500",
              transition: "all 0.3s",
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = "#333";
              e.target.style.borderColor = "#555";
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = "#222";
              e.target.style.borderColor = "#333";
            }}
          >
            🚪 Chiqish
          </button>
        </div>

        {/* Main Content */}
        <div style={{ padding: "40px 20px", maxWidth: "1200px", margin: "0 auto" }}>
          {/* Welcome Card */}
          <div
            style={{
              background: "linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%)",
              border: "1px solid #333",
              borderRadius: "12px",
              padding: "40px",
              marginBottom: "40px",
              textAlign: "center",
            }}
          >
            <h2 style={{ fontSize: "32px", marginBottom: "10px" }}>
              Xush kelibsiz! 🎉
            </h2>
            <p style={{ color: "#999", fontSize: "16px", margin: 0 }}>
              @{userInfo.username} - Mochi Cloud platformasiga muvaffaqiyatli kirdingiz
            </p>
          </div>

          {/* Upload Section */}
          <div
            style={{
              background: "#1a1a1a",
              border: "1px solid #333",
              borderRadius: "12px",
              padding: "30px",
              marginBottom: "40px",
            }}
          >
            <h3 style={{ fontSize: "20px", marginBottom: "20px" }}>
              📤 Rasm yoki Video yuklash
            </h3>

            {/* File Input */}
            <label
              style={{
                display: "block",
                border: "2px dashed #333",
                borderRadius: "10px",
                padding: "40px",
                textAlign: "center",
                cursor: "pointer",
                transition: "all 0.3s",
                marginBottom: "20px",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#555";
                e.currentTarget.style.backgroundColor = "#222";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#333";
                e.currentTarget.style.backgroundColor = "transparent";
              }}
            >
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={handleFileUpload}
                disabled={uploading}
                style={{ display: "none" }}
              />
              <div style={{ fontSize: "40px", marginBottom: "10px" }}>
                {uploading ? "⏳" : "📎"}
              </div>
              <p style={{ margin: 0, color: "#888" }}>
                {uploading
                  ? "Yuklanyapti..."
                  : "Rasmlar va videolarni bu yerga tashlang"}
              </p>
              <p style={{ margin: "5px 0 0 0", fontSize: "12px", color: "#666" }}>
                Maximum fayl hajmi: 50MB
              </p>
            </label>

            {/* Description Input */}
            <div style={{ marginBottom: "20px" }}>
              <label style={{ display: "block", marginBottom: "10px", fontSize: "14px", color: "#999" }}>
                Tavsif (ixtiyoriy)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fayl haqida tavsif kiriting..."
                style={{
                  width: "100%",
                  padding: "12px",
                  fontSize: "14px",
                  background: "#222",
                  border: "1px solid #333",
                  borderRadius: "10px",
                  color: "#fff",
                  outline: "none",
                  boxSizing: "border-box",
                  fontFamily: "inherit",
                  minHeight: "80px",
                  transition: "all 0.3s",
                  resize: "vertical",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "#555";
                  e.target.style.backgroundColor = "#252525";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "#333";
                  e.target.style.backgroundColor = "#222";
                }}
              />
            </div>

            {error && (
              <div
                style={{
                  padding: "14px",
                  background: "#4a1f1f",
                  border: "1px solid #7a3f3f",
                  borderRadius: "10px",
                  color: "#ff6b6b",
                  fontSize: "14px",
                  marginBottom: "20px",
                }}
              >
                ❌ {error}
              </div>
            )}

            {message && (
              <div
                style={{
                  padding: "14px",
                  background: "#1f4a2f",
                  border: "1px solid #3f7a4f",
                  borderRadius: "10px",
                  color: "#4ade80",
                  fontSize: "14px",
                  marginBottom: "20px",
                }}
              >
                {message}
              </div>
            )}
          </div>

          {/* Files Grid */}
          <div>
            <h3 style={{ fontSize: "20px", marginBottom: "20px" }}>
              📁 Yuklangan fayllar ({files.length})
            </h3>

            {files.length === 0 ? (
              <div
                style={{
                  background: "#1a1a1a",
                  border: "1px solid #333",
                  borderRadius: "12px",
                  padding: "40px",
                  textAlign: "center",
                  color: "#666",
                }}
              >
                <p style={{ fontSize: "16px" }}>Hali fayl yuklangan yo'q</p>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                  gap: "20px",
                }}
              >
                {files.map((file, idx) => {
                  const isVideo = file.name.includes("mp4") ||
                    file.name.includes("webm") ||
                    file.name.includes("mov");
                  const isImage = !isVideo;

                  return (
                    <div
                      key={idx}
                      style={{
                        background: "#1a1a1a",
                        border: "1px solid #333",
                        borderRadius: "12px",
                        overflow: "hidden",
                        transition: "all 0.3s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "#555";
                        e.currentTarget.style.transform = "translateY(-5px)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "#333";
                        e.currentTarget.style.transform = "translateY(0)";
                      }}
                    >
                      {/* Preview */}
                      <div
                        style={{
                          width: "100%",
                          height: "200px",
                          background: "#222",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                        }}
                      >
                        {isImage ? (
                          <img
                            src={file.url}
                            alt={file.name}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <video
                            src={file.url}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        )}
                      </div>

                      {/* Info */}
                      <div style={{ padding: "15px" }}>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "12px",
                            color: "#666",
                            marginBottom: "8px",
                          }}
                        >
                          {isVideo ? "🎥 Video" : "🖼️ Rasm"}
                        </p>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "13px",
                            color: "#fff",
                            marginBottom: "10px",
                            wordBreak: "break-all",
                          }}
                        >
                          {file.name.substring(
                            file.name.indexOf("_") + 1
                          )}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            marginTop: "10px",
                          }}
                        >
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              flex: 1,
                              padding: "8px",
                              background: "#333",
                              color: "#fff",
                              textAlign: "center",
                              borderRadius: "6px",
                              fontSize: "12px",
                              textDecoration: "none",
                              border: "1px solid #555",
                              transition: "all 0.3s",
                              cursor: "pointer",
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = "#444";
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = "#333";
                            }}
                          >
                            🔗 Ko'rish
                          </a>
                          <button
                            onClick={() => deleteFile(file.name)}
                            style={{
                              flex: 1,
                              padding: "8px",
                              background: "#4a1f1f",
                              color: "#ff6b6b",
                              border: "1px solid #7a3f3f",
                              borderRadius: "6px",
                              fontSize: "12px",
                              cursor: "pointer",
                              transition: "all 0.3s",
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.background = "#5a2f2f";
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.background = "#4a1f1f";
                            }}
                          >
                            🗑️ O'chir
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  // LOGIN PAGE
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f0f0f",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "linear-gradient(135deg, #1a1a1a 0%, #151515 100%)",
          border: "1px solid #333",
          borderRadius: "16px",
          padding: "40px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.8)",
        }}
      >
        <h1
          style={{
            fontSize: "32px",
            marginBottom: "30px",
            textAlign: "center",
            color: "#fff",
          }}
        >
          🍵 Mochi Cloud
        </h1>

        {step === "username" && (
          <div>
            <h2 style={{ fontSize: "20px", marginBottom: "10px", color: "#fff" }}>
              Kirish
            </h2>
            <p style={{ color: "#888", fontSize: "14px", marginBottom: "24px" }}>
              Avval{" "}
              <a
                href="https://t.me/Mochi_auth_bot"
                target="_blank"
                rel="noreferrer"
                style={{ color: "#888", textDecoration: "underline" }}
              >
                @Mochi_auth_bot
              </a>{" "}
              ga /start bosing
            </p>

            <div style={{ position: "relative", marginBottom: "20px" }}>
              <span
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "14px",
                  fontSize: "18px",
                }}
              >
                📧
              </span>
              <input
                type="text"
                placeholder="@username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && sendUsername()}
                autoFocus
                style={{
                  width: "100%",
                  padding: "14px 14px 14px 44px",
                  fontSize: "16px",
                  background: "#222",
                  border: "1px solid #333",
                  borderRadius: "10px",
                  color: "#fff",
                  outline: "none",
                  transition: "all 0.3s",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "#555";
                  e.target.style.backgroundColor = "#252525";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "#333";
                  e.target.style.backgroundColor = "#222";
                }}
              />
            </div>

            <button
              onClick={sendUsername}
              disabled={loading}
              style={{
                width: "100%",
                padding: "14px",
                fontSize: "16px",
                fontWeight: "600",
                color: "#000",
                background: "#fff",
                border: "none",
                borderRadius: "10px",
                cursor: loading ? "not-allowed" : "pointer",
                transition: "all 0.3s",
                opacity: loading ? 0.7 : 1,
              }}
              onMouseEnter={(e) =>
                !loading && (e.target.style.background = "#f0f0f0")
              }
              onMouseLeave={(e) =>
                !loading && (e.target.style.background = "#fff")
              }
            >
              {loading ? "⏳ Yuborilmoqda..." : "📤 Kod yuborish"}
            </button>
          </div>
        )}

        {step === "code" && (
          <div>
            <h2 style={{ fontSize: "20px", marginBottom: "10px", color: "#fff" }}>
              Kodni kiriting
            </h2>
            <p style={{ color: "#888", fontSize: "14px", marginBottom: "24px" }}>
              Telegram'dan kelgan 6 xonali kodni kiriting
            </p>

            <div style={{ position: "relative", marginBottom: "20px" }}>
              <span
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "14px",
                  fontSize: "18px",
                }}
              >
                🔒
              </span>
              <input
                type="text"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                onKeyPress={(e) =>
                  e.key === "Enter" && code.length === 6 && verifyCode()
                }
                autoFocus
                style={{
                  width: "100%",
                  padding: "14px 14px 14px 44px",
                  fontSize: "24px",
                  fontWeight: "700",
                  letterSpacing: "8px",
                  textAlign: "left",
                  background: "#222",
                  border: "1px solid #333",
                  borderRadius: "10px",
                  color: "#fff",
                  outline: "none",
                  transition: "all 0.3s",
                  boxSizing: "border-box",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "#555";
                  e.target.style.backgroundColor = "#252525";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "#333";
                  e.target.style.backgroundColor = "#222";
                }}
              />
            </div>

            <button
              onClick={verifyCode}
              disabled={loading || code.length !== 6}
              style={{
                width: "100%",
                padding: "14px",
                fontSize: "16px",
                fontWeight: "600",
                color: "#000",
                background:
                  code.length === 6 && !loading ? "#fff" : "#555",
                border: "none",
                borderRadius: "10px",
                cursor:
                  code.length === 6 && !loading
                    ? "pointer"
                    : "not-allowed",
                transition: "all 0.3s",
                marginBottom: "12px",
              }}
              onMouseEnter={(e) =>
                code.length === 6 &&
                !loading &&
                (e.target.style.background = "#f0f0f0")
              }
              onMouseLeave={(e) =>
                code.length === 6 &&
                !loading &&
                (e.target.style.background = "#fff")
              }
            >
              {loading ? "⏳ Tekshirilmoqda..." : "🔓 Kirish"}
            </button>

            <button
              onClick={() => {
                setStep("username");
                setCode("");
                setError("");
                setMessage("");
              }}
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "14px",
                color: "#fff",
                background: "transparent",
                border: "1px solid #333",
                borderRadius: "10px",
                cursor: "pointer",
                transition: "all 0.3s",
              }}
              onMouseEnter={(e) => {
                e.target.style.borderColor = "#555";
                e.target.style.backgroundColor = "#222";
              }}
              onMouseLeave={(e) => {
                e.target.style.borderColor = "#333";
                e.target.style.backgroundColor = "transparent";
              }}
            >
              ← Orqaga
            </button>
          </div>
        )}

        {error && (
          <div
            style={{
              marginTop: "20px",
              padding: "14px",
              background: "#4a1f1f",
              border: "1px solid #7a3f3f",
              borderRadius: "10px",
              color: "#ff6b6b",
              fontSize: "14px",
            }}
          >
            ❌ {error}
          </div>
        )}

        {message && (
          <div
            style={{
              marginTop: "20px",
              padding: "14px",
              background: "#1f4a2f",
              border: "1px solid #3f7a4f",
              borderRadius: "10px",
              color: "#4ade80",
              fontSize: "14px",
            }}
          >
            {message}
          </div>
        )}
      </div>
    </div>
  );
}