// pages/home.js (Main Page)
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qjpqwhwbdpdymxmtaoui.supabase.co',
  'sb_publishable_jvTUUbnAlwPHiy8ZjzPRVQ_eds6l9vF'
);

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          router.push('/');
          return;
        }
        setUser(session.user);
        loadPosts();
      } catch (err) {
        console.error('User check error:', err);
        router.push('/');
      }
    };
    checkUser();
  }, []);

  const loadPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPosts(data || []);
    } catch (err) {
      console.error('Posts load error:', err);
    }
    setLoading(false);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.size > 50 * 1024 * 1024) {
        alert('Fayl 50MB dan katta bo\'lmasligi kerak!');
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!title.trim() || !file) {
      alert('Sarlavha va fayl tanla!');
      return;
    }

    setUploading(true);
    try {
      const fileName = `${user.id}/${Date.now()}_${file.name}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('mochi-files')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('mochi-files')
        .getPublicUrl(fileName);

      const fileUrl = urlData.publicUrl;

      const { error: dbError } = await supabase.from('posts').insert([
        {
          user_id: user.id,
          user_email: user.email,
          user_name: user.user_metadata?.name || user.email.split('@')[0],
          user_avatar: user.user_metadata?.avatar_url || '',
          title: title.trim(),
          description: description.trim(),
          file_url: fileUrl,
          file_type: file.type.startsWith('video') ? 'video' : 'image',
          file_name: fileName,
        },
      ]);

      if (dbError) throw dbError;

      setTitle('');
      setDescription('');
      setFile(null);
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = '';
      
      await loadPosts();
      alert('Muvaffaqiyatli yuklandi! ✅');
    } catch (err) {
      console.error('Upload error:', err);
      alert('Yuklash xatosi: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const deletePost = async (postId, filePath) => {
    if (!confirm('O\'chirishni tasdiqlaysiz?')) return;

    try {
      await supabase.storage.from('mochi-files').remove([filePath]);
      await supabase.from('posts').delete().eq('id', postId);
      loadPosts();
      alert('O\'chirildi! ✅');
    } catch (err) {
      alert('O\'chirish xatosi: ' + err.message);
    }
  };

  if (!user) return <div className="loading">Tekshirilmoqda...</div>;

  return (
    <div className="page-container">
      <header className="header">
        <div className="header-content">
          <h1>🍵 Mochi Cloud</h1>
          <div className="user-info">
            <span>👤 {user.email}</span>
            <button onClick={handleLogout} className="btn btn-logout">
              Chiqish
            </button>
          </div>
        </div>
      </header>

      <div className="upload-section">
        <div className="upload-card">
          <h2>Yangi ma'lumot yuklash</h2>
          
          <form onSubmit={handleUpload} className="upload-form">
            <div className="form-group">
              <label>📝 Sarlavha</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ma'lumotning sarlavhasi..."
                className="input"
              />
            </div>

            <div className="form-group">
              <label>📄 Tavsifi</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Qo'shimcha ma'lumot yozing..."
                className="textarea"
                rows="4"
              />
            </div>

            <div className="form-group">
              <label>📸 Rasm yoki Video (max 50MB)</label>
              <input
                type="file"
                onChange={handleFileChange}
                accept="image/*,video/*"
                className="input-file"
              />
              {file && (
                <div className="file-info">
                  ✅ Tanlangandar: {file.name} ({(file.size / 1024 / 1024).toFixed(2)}MB)
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={uploading || !file || !title}
              className="btn btn-primary"
            >
              {uploading ? '⏳ Yuklanmoqda...' : '📤 Yuklash'}
            </button>
          </form>
        </div>
      </div>

      <div className="posts-section">
        <h2>📚 Barcha Ma'lumotlar</h2>
        {loading ? (
          <div className="loading">Yuklanmoqda...</div>
        ) : posts.length === 0 ? (
          <div className="empty-state">
            <p>Hali ma'lumot yuklangan yo'q 📭</p>
          </div>
        ) : (
          <div className="posts-grid">
            {posts.map((post) => (
              <div key={post.id} className="post-card">
                <div className="post-header">
                  {post.user_avatar && (
                    <img src={post.user_avatar} alt={post.user_name} className="avatar" />
                  )}
                  <div>
                    <p className="post-user">{post.user_name}</p>
                    <p className="post-time">
                      {new Date(post.created_at).toLocaleDateString('uz-UZ')}
                    </p>
                  </div>
                </div>

                <h3 className="post-title">{post.title}</h3>

                <div className="post-media">
                  {post.file_type === 'video' ? (
                    <video controls src={post.file_url} />
                  ) : (
                    <img src={post.file_url} alt={post.title} />
                  )}
                </div>

                {post.description && (
                  <p className="post-description">{post.description}</p>
                )}

                {post.user_id === user.id && (
                  <button
                    onClick={() => deletePost(post.id, post.file_name)}
                    className="btn btn-delete"
                  >
                    🗑️ O'chirish
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}