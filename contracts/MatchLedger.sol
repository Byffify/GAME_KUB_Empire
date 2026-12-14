// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Results of Empires of the New World matches. Only the game server's relayer can write,
/// each match only once, and nothing can be changed afterwards.
contract MatchLedger {
    struct Result {
        uint8 winner; // seat: 0 Spain, 1 England, 2 Portugal, 3 Netherlands
        uint8[4] vp;
        uint8 rounds;
        uint8 humanSeats; // bit i set: seat i was a person
        bytes32 chronicleHash;
        uint64 recordedAt; // 0: not recorded
    }

    address public immutable relayer;
    mapping(bytes32 => Result) private results;

    event MatchRecorded(bytes32 indexed matchId, uint8 winner, uint8[4] vp, uint8 rounds, uint8 humanSeats, bytes32 chronicleHash);

    error NotRelayer();
    error AlreadyRecorded();
    error BadSeat();

    constructor(address relayer_) {
        relayer = relayer_;
    }

    function record(
        bytes32 matchId,
        uint8 winner,
        uint8[4] calldata vp,
        uint8 rounds,
        uint8 humanSeats,
        bytes32 chronicleHash
    ) external {
        if (msg.sender != relayer) revert NotRelayer();
        if (winner > 3) revert BadSeat();
        if (results[matchId].recordedAt != 0) revert AlreadyRecorded();
        results[matchId] = Result(winner, vp, rounds, humanSeats, chronicleHash, uint64(block.timestamp));
        emit MatchRecorded(matchId, winner, vp, rounds, humanSeats, chronicleHash);
    }

    function resultOf(bytes32 matchId) external view returns (Result memory) {
        return results[matchId];
    }
}
