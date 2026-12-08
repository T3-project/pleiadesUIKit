use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CloseRequest {
    pub request_id: u32,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Request {
    Pass,
    Await,
    Begin(CloseRequest),
}

#[derive(Default)]
pub(crate) struct Gate {
    ready: bool,
    sequence: u32,
    pending: Option<u32>,
}

impl Gate {
    pub fn set_ready(&mut self, ready: bool) {
        self.ready = ready;
        // Each registration belongs to the current frontend instance.
        self.pending = None;
    }

    pub fn request(&mut self) -> Request {
        if !self.ready {
            return Request::Pass;
        }
        if self.pending.is_some() {
            return Request::Await;
        }
        self.sequence = self.sequence.wrapping_add(1);
        self.pending = Some(self.sequence);
        Request::Begin(CloseRequest {
            request_id: self.sequence,
        })
    }

    pub fn resolve(&mut self, request_id: u32) -> Result<(), String> {
        if self.pending != Some(request_id) {
            return Err("This close request has expired.".to_owned());
        }
        self.pending = None;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repeated_requests_wait_and_stale_replies_cannot_authorize_close() {
        let mut gate = Gate::default();
        assert_eq!(gate.request(), Request::Pass);
        gate.set_ready(true);
        assert_eq!(
            gate.request(),
            Request::Begin(CloseRequest { request_id: 1 })
        );
        assert_eq!(gate.request(), Request::Await);
        assert!(gate.resolve(2).is_err());
        assert_eq!(gate.resolve(1), Ok(()));
        assert_eq!(
            gate.request(),
            Request::Begin(CloseRequest { request_id: 2 })
        );
        assert!(gate.resolve(1).is_err());
        assert_eq!(gate.resolve(2), Ok(()));
    }

    #[test]
    fn a_new_frontend_registration_invalidates_the_previous_request() {
        let mut gate = Gate::default();
        gate.set_ready(true);
        assert_eq!(
            gate.request(),
            Request::Begin(CloseRequest { request_id: 1 })
        );
        gate.set_ready(true);
        assert!(gate.resolve(1).is_err());
        assert_eq!(
            gate.request(),
            Request::Begin(CloseRequest { request_id: 2 })
        );
    }

    #[test]
    fn removing_the_final_listener_invalidates_any_pending_work() {
        let mut gate = Gate::default();
        gate.set_ready(true);
        assert_eq!(
            gate.request(),
            Request::Begin(CloseRequest { request_id: 1 })
        );
        gate.set_ready(false);
        assert!(gate.resolve(1).is_err());
        assert_eq!(gate.request(), Request::Pass);
    }
}
