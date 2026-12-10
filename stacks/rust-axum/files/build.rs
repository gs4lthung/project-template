// `sqlx::migrate!` nhúng các file trong `migrations/` lúc biên dịch, nhưng cargo không biết thư mục đó: thêm migration
// mới mà không sửa file `.rs` nào thì bản build cũ không có bảng mới (docs/stack/loi-thuong-gap.md S3).
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
