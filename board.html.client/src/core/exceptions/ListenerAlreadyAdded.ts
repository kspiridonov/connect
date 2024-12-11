class ListenerAlreadyAdded extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ListenerAlreadyAdded";
    }
}