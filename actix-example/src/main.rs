use std::io;

use actix_web::{App, HttpResponse, HttpServer, web::{Payload, Query, route}};
use futures::StreamExt;
use serde::Deserialize;

/// Responds to an HTTP request before the full body has been read. 
/// In Actix-web, this causes the conneciton to be dropped before the
/// client expects, which causes difficult-to-debug behavior in Deno's
/// fetch().
///
async fn fast_responder(
    Query(params): Query<Params>,
    mut req_body: Payload,
) -> HttpResponse {

    // If I wait for the full body *before* sending a response, things work:
    if params.drain.unwrap_or(false) {
        while req_body.next().await.is_some() {}
    }

    HttpResponse::Ok().finish()
}

fn main() -> io::Result<()>{
    let port = 9999;
    let server = HttpServer::new(|| {
        App::new().configure(|cfg| {
            cfg.route("/", route().to(fast_responder));
        })
    }).bind(format!("127.0.0.1:{}", port))?;

    let mut system = actix_web::rt::System::new("web server");
    system.block_on(server.run())?;

    Ok(())
}

#[derive(Deserialize)]
struct Params {
    drain: Option<bool>
}
